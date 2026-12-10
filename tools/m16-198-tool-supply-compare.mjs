import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];
const read=arm=>{
 const report=JSON.parse(readFileSync(dir+'/'+arm+'.json','utf8'));
 const rows=readFileSync(dir+'/'+arm+'.log','utf8').split(/\r?\n/).flatMap(l=>{
  const mark=l.indexOf('TOOL_SUPPLY_EVIDENCE {');
  return mark>=0?[JSON.parse(l.slice(mark+'TOOL_SUPPLY_EVIDENCE '.length))]:[];
 });
 assert.equal(report.numTotalTests,18);assert.equal(rows.length,18);
 assert(rows.every(r=>r.parity));
 const failures=report.testResults.flatMap(r=>r.assertionResults).filter(t=>t.status==='failed');
 for(const f of failures)assert(f.failureMessages.join(' ').includes('same autonomous actor actually acquires missing ingredients and crafts'), 'Unexpected invariant/fixture error '+f.title);
 const summary=rows.map(r=>({seed:r.seed,variant:r.variant,qualifiedCrafts:r.qualifiedCrafts,crafts:r.crafts.length,
  firstCraft:r.crafts[0]?.tick??null,blocked:r.blockedGatherChoices,
  specificWithTotalRoom:r.blockedSpecificWithTotalRoom,totalLoad:r.blockedTotalLoad,
  harvestedFlint:r.harvested.filter(h=>h.kind==='flint').reduce((n,h)=>n+h.debit,0),
  harvestedSticks:r.harvested.filter(h=>h.kind==='sticks').reduce((n,h)=>n+h.debit,0),
  firstBlocked:r.firstBlocked,
  final:r.after.people.map(p=>({id:p.id,pack:p.pack,carrying:p.carrying,capacity:p.capacity,action:p.action}))}));
 const positives=summary.filter(r=>!['no-flint','no-knowledge'].includes(r.variant));
 return {passed:report.numPassedTests,failures:failures.map(t=>t.title),positiveCrafts:positives.filter(r=>r.qualifiedCrafts>0).length,
  blocked:summary.reduce((n,r)=>n+r.blocked,0),
  specificWithTotalRoom:summary.reduce((n,r)=>n+r.specificWithTotalRoom,0),
  totalLoad:summary.reduce((n,r)=>n+r.totalLoad,0),rows:summary};
};
const control=read('control'),candidate=read('candidate');
assert.equal(control.passed,15);assert.equal(control.positiveCrafts,9);assert.equal(control.blocked,150);
assert.deepEqual(control.rows.map(r=>[r.seed,r.variant]),candidate.rows.map(r=>[r.seed,r.variant]));
const result={control,candidate,limitation:'Exact older pair only. A reduced blocked choice count is not evidence that all crafting motivation is fixed. Unrelated AI routes and total carrying can still generate blocked targets.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({control:{...control,rows:undefined},candidate:{...candidate,rows:undefined},rows:control.rows.map((r,i)=>({seed:r.seed,variant:r.variant,oldCraft:r.qualifiedCrafts,newCraft:candidate.rows[i].qualifiedCrafts,oldBlocked:r.blocked,newBlocked:candidate.rows[i].blocked,oldSpecific:r.specificWithTotalRoom,newSpecific:candidate.rows[i].specificWithTotalRoom,oldTotal:r.totalLoad,newTotal:candidate.rows[i].totalLoad}))},null,2));
