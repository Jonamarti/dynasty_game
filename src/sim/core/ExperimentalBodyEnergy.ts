/**
 * Experimental adult body-energy ledger. Not imported by src/sim.
 * Units are the existing game's nutrition points, not kcal or kilograms.
 * Appetite and energy expenditure are independent readings; only real
 * assimilated intake enters this ledger. All constants are hypotheses.
 */
export interface EnergyPolicy {
  basePerDay:number; appetitePerDay:number; maxReserveDays:number;
  lowReserveDays:number; highReserveDays:number; deficitGraceDays:number;
  maxCeilingDrop:number; minLowPace:number; minHighPace:number;
  damagePerDeficitDay:number;
}
export interface EnergyState {reserve:number;debt:number;hunger:number}
export const POLICY: Readonly<EnergyPolicy> = Object.freeze({
  basePerDay: 13.2, appetitePerDay: 13.2, maxReserveDays: 12,
  lowReserveDays: 2, highReserveDays: 9, deficitGraceDays: 1,
  maxCeilingDrop: 35, minLowPace: 0.75, minHighPace: 0.90,
  damagePerDeficitDay: 14.4,
});
export const EXERTION: Readonly<Record<string,number>> = Object.freeze({sleep:0.65,rest:0.8,talk:0.9,walk:1,
  forage:1.1,build:1.3,hunt:1.4,flee:1.5});
function nonnegative(value:number,name:string) {
  if(!Number.isFinite(value)||value<0) throw new RangeError(name+' must be finite and nonnegative');
  return value;
}
function validate(p:Readonly<EnergyPolicy>) {
  for(const key of Object.keys(POLICY) as (keyof EnergyPolicy)[])nonnegative(p[key],key);
  if(p.basePerDay<=0||p.lowReserveDays<=0||p.highReserveDays<p.lowReserveDays||
     p.maxReserveDays<=p.highReserveDays||p.maxCeilingDrop>100||
     p.minLowPace>1||p.minHighPace>1)throw new RangeError('invalid policy');
}
function validateState(s:EnergyState,p:Readonly<EnergyPolicy>) {
  for(const key of ['reserve','debt','hunger'] as const)nonnegative(s[key],key);
  if(s.reserve>p.maxReserveDays*p.basePerDay+1e-8||s.hunger>100||
     (s.reserve>1e-8&&s.debt>1e-8))throw new RangeError('invalid energy state');
}
export function createBody({reserveDays=5,hunger=0}={},p=POLICY) {
  validate(p);
  const state={reserve:nonnegative(reserveDays,'reserveDays')*p.basePerDay,debt:0,hunger};
  validateState(state,p);return state;
}
/** Credit only nutrition genuinely retained; never credit offered/undebited food.
 * An already incurred deficit is repaid before usable reserves build.
 * Appetite relief is separate and never creates or deletes stored energy.
 * Overflow is explicitly returned, not silently counted as body fat.
 */
export function receive(state:EnergyState,assimilated:number,p=POLICY) {
  validateState(state,p);nonnegative(assimilated,'assimilated');
  const repaid=Math.min(state.debt,assimilated);
  const deposited=Math.min(assimilated-repaid,Math.max(0,p.maxReserveDays*p.basePerDay-state.reserve));
  const result={reserve:state.reserve+deposited,debt:state.debt-repaid,
    hunger:Math.max(0,state.hunger-assimilated)};
  validateState(result,p);
  return {state:result,repaid,deposited,overflow:assimilated-repaid-deposited};
}
/** No food means expenditure is paid from reserve, then a deficit accrues.
 * Health damage starts only for newly uncovered expenditure beyond grace.
 * No external recovery or competing injury mechanisms are changed here.
 */
export function elapse(state:EnergyState,days:number,{activity='walk',variableExpenditure=false,needFactor=1,extraMultiplier=0}={},p=POLICY) {
  validateState(state,p);nonnegative(days,'days');nonnegative(needFactor,'needFactor');nonnegative(extraMultiplier,'extraMultiplier');
  const multiplier=variableExpenditure?(EXERTION[activity]??1):1;
  const demand=p.basePerDay*days*needFactor*(multiplier+extraMultiplier);
  const drawn=Math.min(state.reserve,demand),uncovered=demand-drawn;
  const result={reserve:state.reserve-drawn,debt:state.debt+uncovered,
    hunger:Math.min(100,state.hunger+p.appetitePerDay*days*needFactor)};
  const grace=p.deficitGraceDays*p.basePerDay;
  const damaging=Math.max(0,result.debt-grace)-Math.max(0,state.debt-grace);
  validateState(result,p);
  return {state:result,demand,drawn,uncovered,damage:damaging*p.damagePerDeficitDay/p.basePerDay};
}
export function condition(state:EnergyState,p=POLICY) {
  validateState(state,p);
  const days=state.reserve/p.basePerDay;
  const low=Math.max(0,1-days/p.lowReserveDays);
  const high=Math.max(0,(days-p.highReserveDays)/(p.maxReserveDays-p.highReserveDays));
  return {reserveDays:days,maxRecoverableHealth:100-p.maxCeilingDrop*low,
    pace:1-(1-p.minLowPace)*low-(1-p.minHighPace)*high};
}
