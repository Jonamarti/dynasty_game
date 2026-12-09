/** #188: real detailed-engine family pantry capability, with the initial
 * red/green opportunity kept separate from outcomes of longer simulations. */
import {describe,expect,it} from 'vitest';
import {CHILD_PANTRY_SEEDS,runChildPantryTrial,type ChildPantryVariant} from '../../../tools/m16-child-pantry-trial.ts';
const variants:ChildPantryVariant[]=['hungry-stocked','hungry-empty','sated-stocked','adult-hungry-stocked',
 'hungry-material-only','hungry-poison-only','hungry-already-supplied'];

describe('M16 #188 dependent-driven pantry acquisition',()=>{
 for(const seed of CHILD_PANTRY_SEEDS)for(const variant of variants){
  it(seed+' / '+variant,()=>{
   const clean=runChildPantryTrial(seed,variant,'clean');
   const r=runChildPantryTrial(seed,variant,'observed');
   expect(r.initial).toBe(clean.initial);
   expect(r.final).toBe(clean.final);
   expect(r.after).toEqual(clean.after);
   expect(r.telemetry).toEqual(clean.telemetry);
   expect(r.parentScoreCount).toBeGreaterThan(0);
   expect(r.after.tick-r.before.tick).toBe(r.limit);
   const child=r.after.people.find(p=>p.id===r.childId)!;
   const meals=r.meals.filter(m=>m.debit>0&&m.hungerAfter<m.hungerBefore&&
     m.childPackBefore===m.childPackAfter&&m.order===null);
   for(const w of r.withdrawals){
    expect(w.received).toBe(w.debit);
    expect(w.order).toBeNull();
    expect(w.target).toBe(r.before.pantry.id);
   }
   for(const d of r.deposits){
    expect(d.debited,'actual donor debit for each deposit').toBe(d.credit);
    expect(d.order).toBeNull();
    expect(d.target).toBe(r.before.pantry.id);
   }
   expect(r.unexplainedPantryChanges).toHaveLength(0);
   const withdrawn=r.withdrawals.reduce((sum,w)=>sum+w.debit,0);
   const deposited=r.deposits.reduce((sum,d)=>sum+d.credit,0);
   if(variant==='hungry-stocked')
    console.log('FAMILY_PANTRY_LEDGER '+JSON.stringify({seed,
     initial:r.before.pantry.berries,final:r.after.pantry.berries,withdrawn,deposited,
     withdrawals:r.withdrawals,deposits:r.deposits,meals,childHunger:child.needs.hunger}));
   // Include actual, independently observed returns to the pantry, not an
   // assumed residual. Any unexplained final delta remains a test failure.
   expect(r.before.pantry.berries+deposited-withdrawn,'stock conservation across the whole trial')
    .toBe(r.after.pantry.berries);
   if(variant==='hungry-stocked'){
    expect(r.takeOffers,'parent has dependent-driven take offer').toBeGreaterThan(0);
    expect(r.takeChoices,'real autonomous withdrawal').toBeGreaterThan(0);
    expect(r.feedChoices,'actual dependent-directed choice').toBeGreaterThan(0);
    expect(meals.some(m=>r.withdrawals.some(w=>w.actor===m.actor&&w.tick<=m.tick&&
     w.item==='berries'&&w.ownHunger<25&&w.childHunger>=r.childFeedAt))).toBe(true);
    expect(child.needs.hunger).toBeLessThan(60);
    expect(r.after.pantry.berries).toBeLessThan(r.before.pantry.berries);

   }else if(variant==='adult-hungry-stocked'){
    expect(r.selfMeals.some(m=>m.hungerAfter<m.hungerBefore&&
      r.withdrawals.some(w=>w.actor===m.actor&&w.tick<=m.tick&&w.item===null))).toBe(true);
   }else if(variant==='hungry-already-supplied'){
    expect(meals.length).toBeGreaterThan(0);
    expect(r.withdrawals).toHaveLength(0);
   }else{
    expect(meals).toHaveLength(0);
    expect(r.withdrawals).toHaveLength(0);
    expect(r.after.pantry.contents).toEqual(r.before.pantry.contents);
    if(variant==='hungry-material-only'||variant==='hungry-poison-only')
     expect(r.takeOffers).toBe(0);
   }
  },20000);
 }
});
