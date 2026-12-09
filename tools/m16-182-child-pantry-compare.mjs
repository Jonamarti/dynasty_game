import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const results=[];
for(const variant of ['hungry-stocked','hungry-empty','sated-stocked','adult-hungry-stocked']){
 const read=mode=>JSON.parse(readFileSync(dir+'/'+variant+'-'+mode+'.json','utf8'));
 const a=read('clean'),b=read('observed');
 assert.equal(a.seed,seed);assert.equal(b.seed,seed);
 assert.equal(a.variant,variant);assert.equal(b.variant,variant);
 assert.equal(a.initial,b.initial);assert.equal(a.final,b.final,'Observer changes actual replay');
 assert.deepEqual(a.after,b.after);assert.deepEqual(a.telemetry,b.telemetry);
 assert.equal(b.after.tick-b.before.tick,b.limit);
 assert(b.parentScoreCount>0,'No actual parent score observed');
 const fed=b.meals.filter(m=>m.debit>0&&m.hungerAfter<m.hungerBefore&&
  m.childPackBefore===m.childPackAfter&&m.order===null);
 for(const w of b.withdrawals){
  assert(w.debit>0);assert.equal(w.received,w.debit,'Withdrawal lost or duplicated food');
  assert.equal(w.order,null);
 }
 const chain=fed.some(m=>b.withdrawals.some(w=>w.actor===m.actor&&w.tick<=m.tick&&
  [b.motherId,b.fatherId].includes(w.actor)));
 const self=b.selfMeals.some(m=>m.debit>0&&m.hungerAfter<m.hungerBefore&&m.order===null&&
  b.withdrawals.some(w=>w.actor===m.actor&&w.tick<=m.tick));
 const status=variant==='hungry-stocked'?(chain&&b.takeChoices>0&&b.feedChoices>0?'observed-capability':'not-demonstrated'):
  variant==='adult-hungry-stocked'?(self&&b.takeChoices>0?'self-access-demonstrated':'self-access-not-demonstrated'):
  (fed.length===0&&b.withdrawals.length===0?'negative-control-held':'unexpected-outcome');
 const firstScore=b.scoreEvidence.find(r=>r.dependentHunger>30&&r.ownHunger<25&&r.pantryFood>0)??b.scoreEvidence[0]??null;
 results.push({variant,status,sameBuildParity:true,elapsed:b.limit,
  parentScoreCount:b.parentScoreCount,takeOffers:b.takeOffers,takeChoices:b.takeChoices,feedChoices:b.feedChoices,
  withdrawals:b.withdrawals,meals:b.meals,selfMeals:b.selfMeals,firstScore,
  before:b.before,after:b.after});
}
writeFileSync(dir+'/comparison.json',JSON.stringify({seed,results},null,2)+'\n');
console.log(JSON.stringify({seed,results},null,2));
if(results.some(r=>['not-demonstrated','self-access-not-demonstrated','unexpected-outcome'].includes(r.status)))
 console.log('::warning::One or more capabilities/controls not demonstrated; diagnostic, not a pass');
