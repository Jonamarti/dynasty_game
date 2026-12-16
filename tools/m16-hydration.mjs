/** #229 adult hydration ledger, pure lab only.
 * Values are normalized game-water points, not liters or clinical thresholds.
 * There is one bounded physical water balance and a separate thirst signal.
 * No reservoir accumulates beyond ordinary hydrated capacity.
 */
export const POLICY=Object.freeze({capacity:100});
function valid(value,label){if(!Number.isFinite(value)||value<0)throw new RangeError(label+' must be finite and nonnegative');return value;}
function validate(state,p){
 valid(p.capacity,'capacity');if(p.capacity===0)throw new RangeError('zero capacity');
 valid(state.water,'water');valid(state.thirst,'thirst');
 if(state.water>p.capacity||state.thirst>100)throw new RangeError('invalid hydration state');
}
export function createHydration(initial={},p=POLICY){
 const {water=p.capacity,thirst=0}=initial;
 const s={water,thirst};validate(s,p);return s;
}
/** Loss and perception rates are inputs: future adapter must derive actual
 * heat, exertion, illness and baseline losses once, not reuse clipped thirst.
 * Amount demanded beyond available water is reported explicitly, never lost
 * to a clamp or counted as real withdrawn water. No health effect here.
 */
export function elapseHydration(state,hours,{lossPerHour,thirstRisePerHour},p=POLICY){
 validate(state,p);valid(hours,'hours');valid(lossPerHour,'lossPerHour');valid(thirstRisePerHour,'thirstRisePerHour');
 const demand=valid(hours*lossPerHour,'water demand');
 const lost=Math.min(state.water,demand);
 const next={water:Math.max(0,state.water-lost),thirst:Math.min(100,state.thirst+hours*thirstRisePerHour)};
 validate(next,p);return {state:next,demand,lost,uncovered:demand-lost};
}
/** Supply only water from a real accepted intake event (drink/food).
 * Salt, rejected or regurgitated fluid must not become positive intake.
 * Excess intake above ordinary capacity is returned, not banked for winter.
 * Signal relief depends on the admitted intake, not on inventory or intent.
 * No absorption-delay, electrolyte, fever, infant or mortality model yet.
 */
export function receiveWater(state,intake,{signalReliefPerUnit=1}={},p=POLICY){
 validate(state,p);valid(intake,'intake');valid(signalReliefPerUnit,'signalReliefPerUnit');
 const deposited=Math.min(intake,p.capacity-state.water);
 const next={water:Math.min(p.capacity,state.water+deposited),
   thirst:Math.max(0,state.thirst-intake*signalReliefPerUnit)};
 validate(next,p);return {state:next,deposited,overflow:intake-deposited};
}
export function hydrationSignals(state,p=POLICY){
 validate(state,p);return {thirst:state.thirst,water:state.water,deficit:p.capacity-state.water,
  deficitFraction:(p.capacity-state.water)/p.capacity};
}
