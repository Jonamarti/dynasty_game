/** Disposable two-state model; normalized game temperature, not Celsius.
 * Same provisional six-minute coefficients as the isolated thermal prototype.
 * Only the headless lab calls this; do not integrate as a calibrated model. */
export interface ThermalState {discomfort:number;coreDebt:number}
export interface ThermalEnvironment {temperature:number;insulation:number;heat:number;wet:boolean;swimming:boolean;fuelFraction:number}
const clamp=(x:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export const MAX_SHIVER_ENERGY_EXTRA=0.75;
export function advanceThermal(s:ThermalState,e:ThermalEnvironment){
 const values=[s.discomfort,s.coreDebt,e.temperature,e.insulation,e.heat,e.fuelFraction];
 if(values.some(v=>!Number.isFinite(v))||s.discomfort<0||s.discomfort>100||s.coreDebt<0||s.coreDebt>100||
   e.insulation<0||e.insulation>1||e.heat<0||e.fuelFraction<0||e.fuelFraction>1)throw new RangeError('invalid thermal input');
 const loss=(Math.max(0,-e.temperature)*(e.swimming?3:1)+(e.wet ? .65 : 0))*(1-e.insulation);
 const externalHeat=e.heat+Math.max(0,e.temperature)*.5;
 const target=clamp(100*(loss-externalHeat),0,100);
 const discomfort=clamp(s.discomfort+(target-s.discomfort)*(target>s.discomfort ? .22 : .65),0,100);
 const requested=clamp(loss-externalHeat-.2,0,.6);
 const shiver=Math.min(requested,.6*e.fuelFraction);
 const balance=.2+externalHeat+shiver-loss;
 const coreDebt=clamp(s.coreDebt+(balance<0?-balance*2:-balance*1.25),0,100);
 return {state:{discomfort,coreDebt},loss,externalHeat,shiver,extraMultiplier:MAX_SHIVER_ENERGY_EXTRA*shiver/.6};
}
