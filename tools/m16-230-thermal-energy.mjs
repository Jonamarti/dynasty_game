/** T0 only: reuse the exact historical thermal and energy ledgers.
 * One step is six game-clock minutes. No gameplay, hydration or sleep mutation.
 * Ordinary energy demand is paid first; shivering cannot borrow energy.
 */
import {elapse, POLICY} from './m16-body-energy.mjs';
import {advanceThermal, THERMAL_POLICY} from './m16-thermal-prototype.mjs';
export const DAYS_PER_STEP=1/240;
export function stepThermalEnergy(body,thermal,environment,options={},policy=POLICY){
 const normal=elapse(body,DAYS_PER_STEP,options,policy);
 const needFactor=options.needFactor??1;
 const maxExtra=policy.basePerDay*DAYS_PER_STEP*needFactor*THERMAL_POLICY.shiverEnergyExtra;
 const fuelFraction=maxExtra>0?Math.min(1,normal.state.reserve/maxExtra):0;
 const heat=advanceThermal(thermal,{...environment,fuelFraction});
 const shiver=elapse(normal.state,DAYS_PER_STEP,{
   variableExpenditure:false,needFactor:needFactor*heat.extraEnergyMultiplier
 },{...policy,appetitePerDay:0});
 return {body:shiver.state,thermal:heat.state,heat,normal,shiver,
   demand:normal.demand+shiver.demand,drawn:normal.drawn+shiver.drawn,
   uncovered:normal.uncovered+shiver.uncovered,damage:normal.damage+shiver.damage};
}
