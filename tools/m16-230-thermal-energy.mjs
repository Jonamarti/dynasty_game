/** T0/T1: reuse the exact historical thermal and energy ledgers.
 * One step is six game-clock minutes. No gameplay, hydration or sleep mutation.
 * Ordinary energy demand is paid first; shivering cannot borrow energy.
 */
import {elapse, POLICY} from './m16-body-energy.mjs';
import {advanceThermal, THERMAL_POLICY} from './m16-thermal-prototype.mjs';
export const DAYS_PER_STEP=1/240;
/** Input is the state after ordinary expenditure, never before it. */
export function payThermalAfterOrdinary(body,thermal,environment,needFactor=1,policy=POLICY){
 if(!Number.isFinite(needFactor)||needFactor<0)throw new RangeError('invalid need factor');
 const maxExtra=policy.basePerDay*DAYS_PER_STEP*needFactor*THERMAL_POLICY.shiverEnergyExtra;
 const fuelFraction=maxExtra>0?Math.min(1,body.reserve/maxExtra):0;
 const heat=advanceThermal(thermal,{...environment,fuelFraction});
 const shiver=elapse(body,DAYS_PER_STEP,{
   variableExpenditure:false,needFactor:needFactor*heat.extraEnergyMultiplier
 },{...policy,appetitePerDay:0});
 return {body:shiver.state,thermal:heat.state,heat,shiver};
}
export function stepThermalEnergy(body,thermal,environment,options={},policy=POLICY){
 const normal=elapse(body,DAYS_PER_STEP,options,policy);
 const r=payThermalAfterOrdinary(normal.state,thermal,environment,options.needFactor??1,policy);
 return {...r,normal,demand:normal.demand+r.shiver.demand,drawn:normal.drawn+r.shiver.drawn,
   uncovered:normal.uncovered+r.shiver.uncovered,damage:normal.damage+r.shiver.damage};
}
