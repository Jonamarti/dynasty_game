/** T1 shadow readings, not production effects. Ordinary demand already paid by #229 needs(). */
import assert from 'node:assert/strict';
import {close} from './m16-229-shadow-ledger.mjs';
import {payThermalAfterOrdinary} from './m16-230-thermal-energy.mjs';
export function initThermal(s,cold){
 assert.equal(s.ticksPerDay,240,'prototype assumes six-minute game ticks');
 assert(Number.isFinite(cold)&&cold>=0&&cold<=100);
 s.thermal={discomfort:cold,coreDebt:0};
 s.thermalTotals={ticks:0,activeTicks:0,disabledTicks:0,lastTick:null,
  shiverTicks:0,shiverDemand:0,shiverDrawn:0,insulatedTicks:0,buildingCoverageTicks:0,
  hearthTicks:0,torchTicks:0,wetTicks:0,swimTicks:0,surfaceHighCoreLowTicks:0,
  urgentCoreTicks:0,urgentCoreLowSurfaceTicks:0,legacyCriticalTicks:0,
  maxDiscomfort:cold,maxCoreDebt:0,maxLegacyCold:cold};
}
export function observeThermal(s,e){
 const t=s.thermalTotals;
 assert(Number.isSafeInteger(e.tick)&&(t.lastTick===null||e.tick>t.lastTick),'duplicate or out-of-order thermal sample');
 assert.equal(t.ticks+1,s.totals.needsTicks,'thermal sample must follow ordinary demand');
 for(const k of ['coldRate','coldBefore','coldAfter','temperature','carried','buildingShelter','hearth','torch','hungerFactor'])
  assert(Number.isFinite(e[k]),'nonfinite '+k);
 assert(e.coldRate>=0&&e.coldBefore>=0&&e.coldBefore<=100&&e.coldAfter>=0&&e.coldAfter<=100);
 assert(e.carried>=0&&e.carried<=1&&e.buildingShelter>=0&&e.buildingShelter<=1&&e.hearth>=0&&(e.torch===0||e.torch===.2));
 assert(typeof e.wet==='boolean'&&typeof e.swimming==='boolean');
 t.lastTick=e.tick;t.ticks++;
 t.maxLegacyCold=Math.max(t.maxLegacyCold,e.coldAfter);
 if(e.coldAfter>=75)t.legacyCriticalTicks++;
 if(e.coldRate===0){t.disabledTicks++;return;}
 t.activeTicks++;
 // Same experimental decomposition as the December adapter: remove the lit
 // torch term from personal insulation; use physical shelter and current fire.
 const clothing=Math.max(0,Math.min(1,1-(1-e.carried)/(1-e.torch)));
 const insulation=Math.max(clothing,e.buildingShelter),heat=Math.max(e.hearth,e.torch);
 const r=payThermalAfterOrdinary(s.energy,s.thermal,{temperature:e.temperature,insulation,heat,wet:e.wet,swimming:e.swimming},e.hungerFactor,s.policy);
 close(r.shiver.uncovered,0);
 s.energy=r.body;s.thermal=r.thermal;s.totals.energyDemand+=r.shiver.demand;
 t.shiverDemand+=r.shiver.demand;t.shiverDrawn+=r.shiver.drawn;
 if(r.heat.shiver>0)t.shiverTicks++;
 if(insulation>0)t.insulatedTicks++;
 if(e.buildingShelter>0)t.buildingCoverageTicks++;
 if(e.hearth>0)t.hearthTicks++;
 if(e.torch>0)t.torchTicks++;
 if(e.wet)t.wetTicks++;
 if(e.swimming)t.swimTicks++;
 if(s.thermal.discomfort>=55&&s.thermal.coreDebt<35)t.surfaceHighCoreLowTicks++;
 if(r.heat.needsUrgentWarmth)t.urgentCoreTicks++;
 if(r.heat.needsUrgentWarmth&&s.thermal.discomfort<15)t.urgentCoreLowSurfaceTicks++;
 t.maxDiscomfort=Math.max(t.maxDiscomfort,s.thermal.discomfort);
 t.maxCoreDebt=Math.max(t.maxCoreDebt,s.thermal.coreDebt);
}
export function validateThermal(s){
 const t=s.thermalTotals;
 assert.equal(t.ticks,s.totals.needsTicks);
 assert.equal(t.ticks,t.activeTicks+t.disabledTicks);
 close(t.shiverDemand,t.shiverDrawn);
 assert(t.shiverDemand<=s.totals.energyDemand+1e-6);
}
