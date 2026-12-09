/** #182: promote exact successful diagnostics into ordinary test coverage.
 * Same-process parity is an additional assertion over the prior standalone
 * runs. No exact historical population requirement or favorable seed search. */
import {describe,expect,it} from 'vitest';
import {SOWING_SEEDS} from '../../../tools/m16-isolated-sowing.ts';
import {HARVEST_VARIANTS,runHarvestTrial} from '../../../tools/m16-isolated-harvest.ts';
import {NURSING_SEEDS,NURSING_VARIANTS,runNursingTrial} from '../../../tools/m16-isolated-nursing.ts';
import {DEFENCE_SEEDS,DEFENCE_VARIANTS,runDefenceTrial} from '../../../tools/m16-isolated-defence.ts';

function parity(a:{initial:string;final:string;after:unknown;telemetry:unknown},
 b:{initial:string;final:string;after:unknown;telemetry:unknown}){
 expect(b.initial,'prepared state').toBe(a.initial);
 expect(b.final,'observer-neutral canonical replay').toBe(a.final);
 expect(b.after).toEqual(a.after);
 expect(b.telemetry).toEqual(a.telemetry);
}

describe('#182 isolated autonomous harvest of a prepared crop',()=>{
 for(const seed of SOWING_SEEDS)for(const variant of HARVEST_VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runHarvestTrial(seed,variant,'clean'),b=runHarvestTrial(seed,variant,'observed');
   parity(a,b);
   expect(b.choiceCount).toBeGreaterThan(0);
   if(variant==='unripe'){
    expect(b.after.tick-b.before.tick).toBe(b.limit);
    expect(b.after.crop.harvests).toBe(0);
    expect(b.effects).toHaveLength(0);
   }else{
    expect(b.after.crop.harvests).toBe(1);
    expect(b.reapChoices).toBeGreaterThan(0);
    expect(b.effects).toHaveLength(1);
    const e=b.effects[0]!;
    expect(e.order).toBeNull();
    expect(e.yielded).toBeGreaterThan(0);
    expect(e.carried).toBe(Math.min(e.room,e.yielded));
    expect(e.ground).toBe(e.yielded-e.carried);
    expect(e.total).toBe(e.yielded);
    expect(e.nutrientAfter).toBeLessThan(e.nutrientBefore);
   }
  },20000);
 }
});

describe('#182 isolated autonomous nursing of an already held infant',()=>{
 for(const seed of NURSING_SEEDS)for(const variant of NURSING_VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runNursingTrial(seed,variant,'clean'),b=runNursingTrial(seed,variant,'observed');
   parity(a,b);
   expect(b.after.tick-b.before.tick).toBe(b.limit);
   expect(b.cryTicks).toBe(a.cryTicks);
   expect(b.maxHunger).toBe(a.maxHunger);
   expect(b.maxThirst).toBe(a.maxThirst);
   expect(b.sessions).toHaveLength(b.sessionCount);
   expect(b.choiceCount).toBeGreaterThan(0);
   const child=b.after.people.find(p=>p.id===b.childId)!;
   expect(child.alive).toBe(true);expect(child.inventory).toEqual([]);
   for(const m of b.sessions){
    expect(m.actor).toBe(b.motherId);expect(m.target).toBe(b.childId);
    expect(m.action).toBe('nurse');expect(m.order).toBeNull();
    expect(m.cry).toBeGreaterThan(0);
    expect(m.hungerAfter).toBe(0);expect(m.thirstAfter).toBe(0);
    expect(m.maternalHungerAfter).toBe(m.maternalHungerBefore);
    expect(m.childPack).toEqual([]);
   }
   if(variant==='sated-short'){
    expect(b.sessions).toHaveLength(0);expect(b.cryTicks).toBe(0);
   }else{
    expect(b.nurseChoices).toBeGreaterThan(0);
    if(variant==='hungry')
     expect(b.sessions.some(m=>m.hungerBefore>=b.hungerThreshold)).toBe(true);
    else if(variant==='thirsty')
     expect(b.sessions.some(m=>m.thirstBefore>=b.thirstThreshold&&m.hungerBefore<b.hungerThreshold)).toBe(true);
    else{
     expect(b.sessions.length).toBeGreaterThanOrEqual(2);
     const mother=b.after.people.find(p=>p.id===b.motherId)!;
     const father=b.after.people.find(p=>p.id===b.fatherId)!;
     expect(mother.needs.hunger).toBeGreaterThan(father.needs.hunger);
    }
   }
  },20000);
 }
});

describe('#182 isolated defence after actual hostile harm',()=>{
 for(const seed of DEFENCE_SEEDS)for(const variant of DEFENCE_VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runDefenceTrial(seed,variant,'clean'),b=runDefenceTrial(seed,variant,'observed');
   parity(a,b);
   expect(b.after.tick-b.before.tick).toBe(b.limit);
   const firstBlow=b.blows.find(h=>h.actor===b.raiderId&&h.target===b.defenderId);
   if(variant==='strong-defender'||variant==='weak-defender'){
    expect(firstBlow,'real attack stimulus').toBeDefined();
    const response=b.decisions.filter(d=>d.attacker===b.raiderId&&d.capable&&
     d.order===null&&d.allowed===null&&d.tick>=firstBlow!.tick);
    const valid=(d:typeof b.decisions[number])=>
     (d.chosen==='attack'&&d.target===b.raiderId)||(d.chosen==='flee'&&d.fleeFrom===b.raiderId);
    expect(response.length,'capable decision opportunity').toBeGreaterThan(0);
    expect(valid(response[0]!)).toBe(true);
    expect(response.every(valid),'all observed capable threat responses').toBe(true);
    const counter=b.blows.some(h=>h.actor===b.defenderId&&h.target===b.raiderId&&
     h.order===null&&h.tick>=firstBlow!.tick&&h.healthAfter<h.healthBefore);
    const retreat=b.retreat.some(r=>r.order===null&&r.walkable&&r.moved>0&&r.to>r.from&&r.tick>=firstBlow!.tick);
    expect(counter||retreat,'physical response, not only a selected action').toBe(true);
   }else if(variant==='neutral-no-attack'){
    expect(firstBlow).toBeUndefined();
    expect(b.blows.some(h=>h.actor===b.defenderId&&h.target===b.raiderId)).toBe(false);
    expect(b.decisions.some(d=>(d.chosen==='attack'&&d.target===b.raiderId)||
     (d.chosen==='flee'&&d.fleeFrom===b.raiderId))).toBe(false);
   }else{
    // Hostility without an order is descriptive, not a requirement never
    // to initiate conflict. Preserve only actual state/telemetry parity.
    expect(b.after.people.length).toBe(b.before.people.length);
   }
  },20000);
 }
});
