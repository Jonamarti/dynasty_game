import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];
const read=arm=>{
 const report=JSON.parse(readFileSync(dir+'/'+arm+'.json','utf8'));
 assert.equal(report.numTotalTests,15);assert.equal(report.numPassedTests,15);
 const rows=readFileSync(dir+'/'+arm+'.log','utf8').split(/\r?\n/).flatMap(l=>{
  const mark=l.indexOf('PURPOSEFUL_EVIDENCE {');
  return mark>=0?[JSON.parse(l.slice(mark+'PURPOSEFUL_EVIDENCE '.length))]:[];
 });
 assert.equal(rows.length,15);assert(rows.every(r=>r.parity));
 const summary=rows.map(r=>({seed:r.seed,variant:r.variant,status:r.status,ticks:r.ticks,
  crafts:r.crafts.length,qualified:r.qualified,fullChain:r.fullChain,fellings:r.fellings.length,blocked:r.blocked,
  harvestedFlint:r.harvests.filter(h=>h.kind==='flint').reduce((n,h)=>n+h.debit,0),
  harvestedSticks:r.harvests.filter(h=>h.kind==='sticks').reduce((n,h)=>n+h.debit,0),
  firstDecisions:r.firstDecisions,lastDecisions:r.lastDecisions,final:r.after}));
 return summary;
};
const control=read('control'),candidate=read('candidate');
assert.deepEqual(control.map(r=>[r.seed,r.variant]),candidate.map(r=>[r.seed,r.variant]));
const stats=rows=>Object.fromEntries(['site-prepared','site-full','site-finite','site-no-flint','no-site-full'].map(variant=>{
 const r=rows.filter(x=>x.variant===variant);assert.equal(r.length,3);
 return [variant,{crafts:r.filter(x=>x.crafts>0).length,fellings:r.filter(x=>x.fellings>0).length,
  fullChain:r.filter(x=>x.fullChain).length,blocked:r.reduce((n,x)=>n+x.blocked,0)}];
}));
const before=stats(control),after=stats(candidate);
assert.deepEqual(before['site-full'],{crafts:0,fellings:0,fullChain:0,blocked:82});
assert.deepEqual(before['site-finite'],{crafts:2,fellings:2,fullChain:2,blocked:0});
assert.deepEqual(before['no-site-full'],{crafts:2,fellings:0,fullChain:0,blocked:35});
const result={before,after,control,candidate,limitation:'Fixed pilot; not a calibrated success rate. Capacity filtering alone need not solve deliberate ingredient acquisition.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({before,after,rows:control.map((r,i)=>({seed:r.seed,variant:r.variant,oldStatus:r.status,newStatus:candidate[i].status,oldBlocked:r.blocked,newBlocked:candidate[i].blocked,newTicks:candidate[i].ticks,newFlint:candidate[i].harvestedFlint,newSticks:candidate[i].harvestedSticks}))},null,2));
