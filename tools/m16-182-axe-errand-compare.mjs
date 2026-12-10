import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];
const read=arm=>{
 const report=JSON.parse(readFileSync(dir+'/'+arm+'.json','utf8'));
 assert.equal(report.numTotalTests,27);assert.equal(report.numPassedTests,27);
 const rows=readFileSync(dir+'/'+arm+'.log','utf8').split(/\r?\n/).flatMap(l=>{
  const mark=l.indexOf('PURPOSEFUL_EVIDENCE {');return mark>=0?[JSON.parse(l.slice(mark+'PURPOSEFUL_EVIDENCE '.length))]:[];
 });
 assert.equal(rows.length,27);assert(rows.every(r=>r.parity&&r.firstScore));
 return rows;
};
const control=read('control'),candidate=read('candidate');
assert.deepEqual(control.map(r=>[r.seed,r.variant]),candidate.map(r=>[r.seed,r.variant]));
for(const r of control)assert.equal(r.firstScore.supply,null);
for(const r of candidate){
 const positive=['site-full','site-finite'].includes(r.variant);
 assert.equal(!!r.firstScore.supply,positive,'Initial opportunity gate '+r.seed+' '+r.variant);
 if(positive){
  assert(r.firstScore.score>0);assert.equal(r.firstScore.supply.count,1);
  assert.equal(r.firstScore.supply.siteId,r.before.site.id);
 }
}
const variants=['site-prepared','site-full','site-finite','site-no-flint','no-site-full'];
const stats=rows=>Object.fromEntries(variants.map(variant=>{
 const rr=rows.filter(r=>r.variant===variant);
 return [variant,{crafts:rr.filter(r=>r.crafts.length>0).length,fellings:rr.filter(r=>r.fellings.length>0).length,
  fullChain:rr.filter(r=>r.fullChain).length,namedTrips:rr.reduce((n,r)=>n+r.namedTrips.length,0),
  blocked:rr.reduce((n,r)=>n+r.blocked,0)}];
}));
const before=stats(control),after=stats(candidate);
const out={before,after,rows:control.map((r,i)=>({seed:r.seed,variant:r.variant,
 oldStatus:r.status,newStatus:candidate[i].status,oldTicks:r.ticks,newTicks:candidate[i].ticks,
 newOffer:candidate[i].firstScore.supply,namedTrips:candidate[i].namedTrips,
 newCrafts:candidate[i].crafts,newFellings:candidate[i].fellings})),
 limitation:'Branch-only prototype with a capacity-only control. First-score eligibility and ledgers are strict; spontaneous completion is descriptive. No merge or calibrated fertility/productivity claim.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({before,after,rows:out.rows.map(r=>({seed:r.seed,variant:r.variant,oldStatus:r.oldStatus,newStatus:r.newStatus,oldTicks:r.oldTicks,newTicks:r.newTicks,newOffer:r.newOffer,namedTrips:r.namedTrips.length}))},null,2));
