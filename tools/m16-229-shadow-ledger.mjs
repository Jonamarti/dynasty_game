/** Shadow adult ledger, never a game-state mutation. All units are game proxies. */
import assert from 'node:assert/strict';
import {createBody,receive,elapse,POLICY as ENERGY} from './m16-body-energy.mjs';
import {createHydration,elapseHydration,receiveWater} from './m16-hydration.mjs';
import {createSleepState,advanceSleep} from './m16-sleep-debt.mjs';
export const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`balance ${a} != ${b}`);
export function createShadow({hunger,thirst,ticksPerDay,hungerRate}){
 const policy={...ENERGY,basePerDay:hungerRate*ticksPerDay,appetitePerDay:hungerRate*ticksPerDay};
 const energy=createBody({hunger,reserveDays:5},policy),water=createHydration({thirst}),sleep=createSleepState();
 return {policy,ticksPerDay,energy,water,sleep,initial:{energy:energy.reserve,water:water.water},
  totals:{energyDemand:0,energyCredit:0,energyOverflow:0,energyUnknown:0,waterDemand:0,
   waterLost:0,waterUncovered:0,waterCredit:0,waterOverflow:0,waterUnknown:0,
   poisonHungerPressure:0,awakeDebt:0,repaidDebt:0,effortAdded:0,effortRecovered:0,
   needsTicks:0,executedTicks:0,actualSleep:0,actualRest:0,awakeTicks:0,unknownPhaseTicks:0,
   freshwaterTicks:0,saltwaterTicks:0,meals:0,uncertainMeals:0,qualitySum:0}};
}
function creditWater(s,amount){
 const r=receiveWater(s.water,amount);s.water=r.state;
 s.totals.waterCredit+=amount;s.totals.waterOverflow+=r.overflow;
}
function loseWater(s,amount){
 const hours=24/s.ticksPerDay;
 const r=elapseHydration(s.water,hours,{lossPerHour:amount/hours,thirstRisePerHour:amount/hours});
 s.water=r.state;s.totals.waterDemand+=r.demand;s.totals.waterLost+=r.lost;s.totals.waterUncovered+=r.uncovered;
}
export function needs(s,e){
 const r=elapse(s.energy,1/s.ticksPerDay,{needFactor:e.hungerFactor},s.policy);
 close(r.demand,e.hungerDemand);s.energy=r.state;s.totals.energyDemand+=r.demand;s.totals.needsTicks++;
 loseWater(s,e.waterDemand);
}
export function poisonLoss(s,e){
 // The old loss is a game proxy, not a measured physical volume.
 loseWater(s,e.waterDemand);s.totals.poisonHungerPressure+=e.hungerPressure;
}
export function meal(s,e){
 s.totals.meals++;
 assert(e.amount>0&&e.amount<=1);
 // Nominal nutrients after the actual debit, not clinically known absorption.
 // Do not assume retained nutrition/water on a modelled poisoning or an
 // unassessed risk; report the excluded amount rather than granting it.
 if(e.outcome!=='no_modelled_risk'&&e.outcome!=='no_new_illness'){
  s.totals.uncertainMeals++;s.totals.energyUnknown+=e.nutrition;s.totals.waterUnknown+=e.water;return;
 }
 const r=receive(s.energy,e.nutrition,s.policy);s.energy=r.state;
 s.totals.energyCredit+=e.nutrition;s.totals.energyOverflow+=r.overflow;
 creditWater(s,e.water);
}
export function executed(s,{phase,fresh,salt,quality}){
 assert(['sleep','rest','awake'].includes(phase));assert(!(fresh&&salt));
 s.totals.executedTicks++;
 if(fresh){s.totals.freshwaterTicks++;creditWater(s,6);}
 if(salt){s.totals.saltwaterTicks++;loseWater(s,4);}
 // Deliberately fixed-quality/flat-effort arm, no conversion of existing
 // possibly >1 quality to the laboratory's normalized [0,1] range.
 // A sleep event is sufficient even with zero legacy fatigue relief.
 const r=advanceSleep(s.sleep,24/s.ticksPerDay,{phase,effort:1,quality:1});s.sleep=r.state;
 if(phase==='sleep'){s.totals.actualSleep++;s.totals.qualitySum+=quality;}
 else if(phase==='rest')s.totals.actualRest++;
 else s.totals.awakeTicks++;
 s.totals.awakeDebt+=r.addedDebt;s.totals.repaidDebt+=r.repaidDebt;
 s.totals.effortAdded+=r.addedEffort;s.totals.effortRecovered+=r.recoveredEffort;
}
export function validateShadow(s){
 const t=s.totals;
 close(s.energy.reserve-s.energy.debt,s.initial.energy+t.energyCredit-t.energyOverflow-t.energyDemand);
 close(s.water.water,s.initial.water+t.waterCredit-t.waterOverflow-t.waterLost);
 close(t.waterDemand,t.waterLost+t.waterUncovered);
 close(s.sleep.sleepDebt,t.awakeDebt-t.repaidDebt);
 close(s.sleep.effortFatigue,t.effortAdded-t.effortRecovered);
 assert.equal(t.executedTicks,t.actualSleep+t.actualRest+t.awakeTicks);
 assert.equal(t.needsTicks,t.executedTicks+t.unknownPhaseTicks);
}
