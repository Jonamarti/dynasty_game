/** Isolated deterministic thermal prototype, NOT a Celsius or medical model.
 * One tick is six game-clock minutes. No production imports, no RNG.
 * The fast comfort reading is separate from the slow thermal deficit.
 */
const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(high,x));
export const THERMAL_POLICY=Object.freeze({
 comfortRise:0.22,comfortRecovery:0.65,basalHeat:0.2,maxShiver:0.6,
 shiverEnergyExtra:0.75,coreCoolRate:2,coreWarmRate:1.25
});
export function advanceThermal(state,env,p=THERMAL_POLICY){
 const {temperature,insulation=0,heat=0,wet=false,swimming=false,fuelFraction=1}=env;
 for(const value of [state.discomfort,state.coreDebt,temperature,insulation,heat,fuelFraction]){
  if(!Number.isFinite(value))throw new RangeError('nonfinite thermal input');
 }
 if(state.discomfort<0||state.discomfort>100||state.coreDebt<0||state.coreDebt>100||
   insulation<0||insulation>1||heat<0||fuelFraction<0||fuelFraction>1)throw new RangeError('invalid thermal input');
 // Clothing/refuges slow environmental loss; they do not supply a heat term.
 const loss=(Math.max(0,-temperature)*(swimming?3:1)+(wet?0.65:0))*(1-insulation);
 const externalHeat=heat+Math.max(0,temperature)*0.5;
 const target=clamp(100*(loss-externalHeat),0,100);
 const discomfort=clamp(state.discomfort+(target-state.discomfort)*(target>state.discomfort?p.comfortRise:p.comfortRecovery),0,100);
 // Fuel fraction is an experimental input from a future actual energy ledger,
 // not a grant of calories. Shivering pays an extra energy cost only once.
 const requestedShiver=clamp(loss-externalHeat-p.basalHeat,0,p.maxShiver);
 const shiver=Math.min(requestedShiver,p.maxShiver*fuelFraction);
 const balance=p.basalHeat+externalHeat+shiver-loss;
 const coreDebt=clamp(state.coreDebt+(balance<0?-balance*p.coreCoolRate:-balance*p.coreWarmRate),0,100);
 return {state:{discomfort,coreDebt},loss,externalHeat,shiver,extraEnergyMultiplier:p.shiverEnergyExtra*shiver/p.maxShiver,
  needsUrgentWarmth:coreDebt>=35,comfortableEnough:discomfort<15&&coreDebt<15};
}
