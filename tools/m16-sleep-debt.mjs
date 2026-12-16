/** Adult sleep/exertion ledger for #229, experiment only.
 * Hours are simulated hours; effort units and all coefficients are hypotheses.
 * The current game is not a consumer of this module.
 */
import {perceivedFatigue} from '../src/sim/core/Circadian.ts';

export const POLICY=Object.freeze({
  wakeDebtPerHour:1,
  sleepRepaymentPerHour:2,
  exertionPerHour:1,
  restRecoveryPerHour:2,
  sleepEffortRecoveryPerHour:3,
  debtAtFullPressure:24,
  circadianAmplitude:60,
});

function nonnegative(value,name){
  if(!Number.isFinite(value)||value<0)throw new RangeError(name+' must be finite and nonnegative');
  return value;
}
function validatePolicy(p){
  for(const key of Object.keys(POLICY))nonnegative(p[key],key);
  if(p.debtAtFullPressure===0)throw new RangeError('debtAtFullPressure must be positive');
}
function validateState(s){
  nonnegative(s.sleepDebt,'sleepDebt');
  nonnegative(s.effortFatigue,'effortFatigue');
}
export function createSleepState({sleepDebt=0,effortFatigue=0}={}){
  const state={sleepDebt,effortFatigue};
  validateState(state);
  return state;
}

/** Pass actual elapsed phase, not a scored action or an order. Failed sleep
 * and travel to bed are awake intervals. Rest is also awake: only real sleep
 * repays sleep debt. Quality is a normalized experimental factor [0,1].
 * There is no midnight reset and no cap on the physical debt ledger.
 */
export function advanceSleep(state,hours,{phase='awake',effort=1,quality=1}={},p=POLICY){
  validatePolicy(p);validateState(state);nonnegative(hours,'hours');
  nonnegative(effort,'effort');nonnegative(quality,'quality');
  if(quality>1||!['awake','rest','sleep'].includes(phase))throw new RangeError('invalid phase or quality');
  const addedDebt=phase==='sleep'?0:p.wakeDebtPerHour*hours;
  const repaidDebt=phase==='sleep'?Math.min(state.sleepDebt,p.sleepRepaymentPerHour*hours*quality):0;
  const addedEffort=phase==='awake'?p.exertionPerHour*hours*effort:0;
  const effortRate=phase==='rest'?p.restRecoveryPerHour:phase==='sleep'?p.sleepEffortRecoveryPerHour:0;
  const recoveredEffort=Math.min(state.effortFatigue,effortRate*hours*quality);
  const next={sleepDebt:state.sleepDebt+addedDebt-repaidDebt,
    effortFatigue:state.effortFatigue+addedEffort-recoveredEffort};
  validateState(next);
  return {state:next,addedDebt,repaidDebt,addedEffort,recoveredEffort};
}

/** Reuse the game's existing circadian perception. Only the displayed signal
 * is bounded. Two saturated readings need not have the same debt or recovery
 * time. Effort remains a distinct physical reading, not a second sleep clock.
 */
export function sleepSignals(state,dayFraction,p=POLICY){
  validatePolicy(p);validateState(state);
  if(!Number.isFinite(dayFraction)||dayFraction<0||dayFraction>1)throw new RangeError('invalid day fraction');
  const debtPressure=100*state.sleepDebt/p.debtAtFullPressure;
  return {sleepiness:perceivedFatigue(debtPressure,dayFraction,p.circadianAmplitude),
    sleepDebt:state.sleepDebt,effortFatigue:state.effortFatigue};
}
