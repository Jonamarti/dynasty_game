/** #182: promote the measured, isolated autonomous capabilities to ordinary CI.
 * The former branch-only pilots ran in separate processes; these tests also
 * exercise same-process replay and make missing positive outcomes fail. */
import {describe,expect,it} from 'vitest';
import {SOW_SEED} from '../entities/Field.ts';
import {SOWING_SEEDS,runSowingTrial,type SowingVariant} from '../../../tools/m16-isolated-sowing.ts';
import {FEEDING_SEEDS,runFeedingTrial,type FeedingVariant} from '../../../tools/m16-isolated-feeding.ts';

function expectParity(a:{initial:string;final:string;after:unknown;telemetry:unknown},
 b:{initial:string;final:string;after:unknown;telemetry:unknown;choiceCount:number}){
 expect(b.initial,'prepared initial state').toBe(a.initial);
 expect(b.final,'observer-neutral canonical replay').toBe(a.final);
 expect(b.after).toEqual(a.after);
 expect(b.telemetry).toEqual(a.telemetry);
 expect(b.choiceCount,'real choices observed').toBeGreaterThan(0);
}

describe('M16 #182 autonomous sowing on a prepared plot',()=>{
 for(const seed of SOWING_SEEDS)for(const variant of ['eligible','no-seed','no-knowledge'] as SowingVariant[]){
  it(seed+' / '+variant,()=>{
   const clean=runSowingTrial(seed,variant,'clean');
   const observed=runSowingTrial(seed,variant,'observed');
   expectParity(clean,observed);
   expect(observed.before.crop.stage).toBe('fallow');
   if(variant==='eligible'){
    expect(observed.after.crop.stage).toBe('growing');
    expect(observed.sowChoices).toBeGreaterThan(0);
    expect(observed.effects).toHaveLength(1);
    const effect=observed.effects[0]!;
    expect(effect.order).toBeNull();
    expect(effect.seedDebit).toBe(SOW_SEED);
    expect(effect.soilAfter).toBeLessThan(effect.soilBefore);
   }else{
    expect(observed.after.tick-observed.before.tick).toBe(observed.limit);
    expect(observed.after.crop.stage).toBe('fallow');
    expect(observed.effects).toHaveLength(0);
    expect(observed.sowChoices).toBe(0);
   }
  },20000);
 }
});

describe('M16 #182 autonomous care of a weaned dependent, with food in hand',()=>{
 for(const seed of FEEDING_SEEDS)for(const variant of ['hungry-stocked','hungry-empty','sated-stocked'] as FeedingVariant[]){
  it(seed+' / '+variant,()=>{
   const clean=runFeedingTrial(seed,variant,'clean');
   const observed=runFeedingTrial(seed,variant,'observed');
   expectParity(clean,observed);
   expect(observed.after.tick-observed.before.tick).toBe(observed.limit);
   const child=observed.after.people.find(p=>p.id===observed.childId)!;
   expect(child.alive).toBe(true);
   const meals=observed.meals.filter(m=>m.debit>0&&m.hungerAfter<m.hungerBefore&&
      m.childPackBefore===m.childPackAfter&&m.order===null);
   if(variant==='hungry-stocked'){
    expect(observed.feedChoices).toBeGreaterThan(0);
    expect(meals.length,'actual meal, not a transfer').toBeGreaterThan(0);
    expect(child.needs.hunger).toBeLessThan(observed.before.people.find(p=>p.id===observed.childId)!.needs.hunger);
    for(const meal of meals){
     expect([observed.motherId,observed.fatherId]).toContain(meal.actor);
     expect(meal.target).toBe(observed.childId);
    }
   }else{
    expect(meals).toHaveLength(0);
    if(variant==='hungry-empty')expect(observed.meals).toHaveLength(0);
    // A non-feeding social transfer need not be prohibited in the sated case.
    else expect(child.needs.hunger).toBeLessThan(observed.childFeedAt);
   }
  },20000);
 }
});
