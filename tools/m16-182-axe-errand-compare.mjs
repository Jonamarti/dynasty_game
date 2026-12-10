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
// A real project plus an indexed tree is not proof of a first-tick
// chopping opportunity: the normal scorer also applies effective sight,
// memory, camp reach and other gates. Use the paired, already-existing
// carried-axe control as an independent witness on the unmodified scorer.
// Never infer eligibility from the new supply offer itself or its outcome.
const seeds=[...new Set(control.map(r=>r.seed))];
assert.equal(seeds.length,3);
const hasChop=r=>r.firstScore.offers.some(o=>o.id==='chop'&&o.score>0);
const initialOpportunity=new Map();
for(const seed of seeds){
 const a=control.find(r=>r.seed===seed&&r.variant==='site-carried-axe');
 const b=candidate.find(r=>r.seed===seed&&r.variant==='site-carried-axe');
 assert(a&&b,'Missing paired carried-axe witness '+seed);
 assert.deepEqual(a.before,b.before,'Witness fixture parity '+seed);
 assert.equal(a.firstScore.actor,b.firstScore.actor);
 assert.equal(a.firstScore.tick,b.firstScore.tick);
 assert.equal(hasChop(a),hasChop(b),'Existing chop eligibility changed '+seed);
 initialOpportunity.set(seed,hasChop(a));
}
// Keep the assertion non-vacuous: exercise both eligible and gated starts.
assert([...initialOpportunity.values()].some(Boolean),'No eligible initial timber witness');
assert([...initialOpportunity.values()].some(v=>!v),'No gated initial timber witness');
for(const r of control){
 assert.equal(r.firstScore.supply,null);
 assert.equal(r.namedTrips.length,0);
}
for(const r of candidate){
 const raw=['site-full','site-finite'].includes(r.variant);
 const witness=control.find(a=>a.seed===r.seed&&a.variant==='site-carried-axe');
 if(raw){
  assert.deepEqual(r.before.tree,witness.before.tree,'Paired tree '+r.seed);
  assert.deepEqual(r.before.site,witness.before.site,'Paired site '+r.seed);
  assert.equal(r.firstScore.actor,witness.firstScore.actor);
  assert.equal(r.firstScore.tick,witness.firstScore.tick);
  assert(r.before.stock.flint>=1&&r.before.stock.sticks>=1);
 }
 const eligible=raw&&initialOpportunity.get(r.seed);
 assert.equal(!!r.firstScore.supply,eligible,'Initial opportunity gate '+r.seed+' '+r.variant);
 if(eligible){
  assert(r.firstScore.score>0);assert.equal(r.firstScore.supply.count,1);
  assert.equal(r.firstScore.supply.siteId,r.before.site.id);
  assert(['flint','sticks'].includes(r.firstScore.supply.item));
 }
 if(!raw)assert.equal(r.namedTrips.length,0,'Unexpected named ingredient trip '+r.seed+' '+r.variant);
}
const variants=['site-prepared','site-full','site-finite','site-no-flint','no-site-full'];
const stats=rows=>Object.fromEntries(variants.map(variant=>{
 const rr=rows.filter(r=>r.variant===variant);
 return [variant,{crafts:rr.filter(r=>r.crafts.length>0).length,fellings:rr.filter(r=>r.fellings.length>0).length,
  fullChain:rr.filter(r=>r.fullChain).length,namedTrips:rr.reduce((n,r)=>n+r.namedTrips.length,0),
  blocked:rr.reduce((n,r)=>n+r.blocked,0)}];
}));
const before=stats(control),after=stats(candidate);
const out={before,after,initialOpportunity:Object.fromEntries(initialOpportunity),rows:control.map((r,i)=>({seed:r.seed,variant:r.variant,
 oldStatus:r.status,newStatus:candidate[i].status,oldTicks:r.ticks,newTicks:candidate[i].ticks,
 newOffer:candidate[i].firstScore.supply,namedTrips:candidate[i].namedTrips,
 newCrafts:candidate[i].crafts,newFellings:candidate[i].fellings})),
 limitation:'Branch-only prototype with a capacity-only control. First-score eligibility is witnessed by matched carried-axe controls in the original engine; ledgers are strict; spontaneous completion is descriptive. No merge or calibrated fertility/productivity claim.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({before,after,initialOpportunity:out.initialOpportunity,rows:out.rows.map(r=>({seed:r.seed,variant:r.variant,oldStatus:r.oldStatus,newStatus:r.newStatus,oldTicks:r.oldTicks,newTicks:r.newTicks,newOffer:r.newOffer,namedTrips:r.namedTrips.length}))},null,2));
