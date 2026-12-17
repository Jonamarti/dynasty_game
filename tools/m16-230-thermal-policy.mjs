/**
 * #230 T2a: bounded, pure thermal feasibility projection. NOT a Brain scorer.
 * No inference of paths, visibility, admission, food or real recovery; callers
 * must supply those facts. The six-minute step reuses T0/T1's single ledger.
 * Results are hypothetical, never credited to the live actor. No RNG.
 */
import {stepThermalEnergy} from './m16-230-thermal-energy.mjs';
import {POLICY} from './m16-body-energy.mjs';
const URGENT=35; // same experimental threshold as the original thermal prototype
const RECOVERED=15;
const EPS=1e-8;
const finite=(x,name,min=0,max=Infinity)=>{
 if(!Number.isFinite(x)||x<min||x>max)throw new RangeError('invalid '+name);
 return x;
};
function ticks(x,name,min=0){
 if(!Number.isSafeInteger(x)||x<min)throw new RangeError('invalid '+name);
 return x;
}
/** Only explicitly covered AND admitted tiles receive building insulation.
 * A wall tile, capacity rejection, or a shelter label alone is not protection.
 * Clothing and real fire remain separate, following the T1 shadow decomposition.
 */
export function physicalEnvironment(c){
 for(const k of ['covered','admitted','wet','swimming'])
   if(typeof c[k]!=='boolean')throw new TypeError('missing physical fact '+k);
 const clothing=finite(c.clothing,'clothing',0,1);
 const building=finite(c.buildingShelter,'buildingShelter',0,1);
 const hearth=finite(c.hearth,'hearth'),torch=finite(c.torch,'torch');
 return {temperature:finite(c.temperature,'temperature',-Infinity),
   insulation:Math.max(clothing,c.covered&&c.admitted?building:0),
   heat:Math.max(hearth,torch),wet:c.wet,swimming:c.swimming};
}
/** A bounded counterfactual, with explicit route exposure and destination.
 * No nutritional/water credit for an offered meal, no sleep credit, no
 * assumption of ongoing availability beyond the supplied horizon.
 * The current #229 flat ordinary expenditure is intentional until P2 audit.
 */
export function assessThermalPlan({body,thermal,plan,horizonTicks,needFactor=1,policy=POLICY}){
 ticks(horizonTicks,'horizonTicks',1);
 // One experimental game-day limit; caller chooses the actual shorter horizon.
 if(horizonTicks>240)throw new RangeError('horizon exceeds experimental bound');
 finite(needFactor,'needFactor');
 finite(thermal.coreDebt,'coreDebt',0,100);
 finite(thermal.discomfort,'discomfort',0,100);
 if(!['warmth','brief-task','intake','sleep','rest'].includes(plan.kind))
   throw new RangeError('unknown plan kind');
 const rejected=reason=>({feasible:false,verdict:'infeasible',reason});
 for(const fact of ['known','reachable','executorFeasible','available','requiresRoof']){
   if(typeof plan[fact]!=='boolean')throw new TypeError('missing plan fact '+fact);
 }
 if(!plan.known)return rejected('unknown-target');
 if(!plan.reachable)return rejected('unreachable-target');
 if(!plan.available)return rejected('unavailable-target');
 if(!plan.executorFeasible)return rejected('executor-rejects');
 const stayEnvironment=physicalEnvironment(plan.stay.context);
 if(plan.requiresRoof&&(!plan.stay.context.covered||!plan.stay.context.admitted))
   return rejected('no-physical-admitted-cover');
 const stayTicks=ticks(plan.stay.ticks,'stay ticks',1);
 if(!Array.isArray(plan.route))throw new TypeError('missing route');
 const route=plan.route.map(s=>({ticks:ticks(s.ticks,'route ticks',1),env:physicalEnvironment(s.context)}));
 const routeTicks=route.reduce((n,s)=>n+s.ticks,0);
 if(!Number.isSafeInteger(routeTicks)||routeTicks+stayTicks>horizonTicks)
   return rejected('beyond-horizon');
 let b={...body},t={...thermal},elapsed=0,peak=t.coreDebt,
   shiverDemand=0,ordinaryDemand=0,drawn=0,uncovered=0,firstCoreRelief=null,
   firstBelowUrgent=t.coreDebt<URGENT?0:null,firstBelowRecovered=t.coreDebt<RECOVERED?0:null;
 const advance=(env,count)=>{
   for(let i=0;i<count;i++){
     const r=stepThermalEnergy(b,t,env,{needFactor,variableExpenditure:false},policy);
     b=r.body;t=r.thermal;elapsed++;
     peak=Math.max(peak,t.coreDebt);shiverDemand+=r.shiver.demand;
     ordinaryDemand+=r.normal.demand;drawn+=r.drawn;uncovered+=r.uncovered;
     if(firstCoreRelief===null&&t.coreDebt<thermal.coreDebt-EPS)firstCoreRelief=elapsed;
     if(firstBelowUrgent===null&&t.coreDebt<URGENT)firstBelowUrgent=elapsed;
     if(firstBelowRecovered===null&&t.coreDebt<RECOVERED)firstBelowRecovered=elapsed;
   }
 };
 for(const s of route)advance(s.env,s.ticks);
 const arrivalDebt=t.coreDebt;
 advance(stayEnvironment,stayTicks);
 const urgentNow=thermal.coreDebt>=URGENT,urgentDuring=peak>=URGENT;
 const netRelief=t.coreDebt<thermal.coreDebt-EPS;
 const destinationRelief=t.coreDebt<arrivalDebt-EPS;
 const reserveExhausted=b.reserve<=EPS||uncovered>EPS;
 // A candidate is not a command, priority score or guarantee. An essential
 // intake/sleep plan with competing risks must be reviewed by joint physiology;
 // do not silently discard it or force a futile shelter loop.
 let verdict='candidate',reason='bounded-low-core-risk';
 if(plan.kind==='warmth'){
   if(!destinationRelief&&(urgentDuring||arrivalDebt>=RECOVERED)){
     verdict='avoid';reason='no-projected-destination-recovery';
   }else if(urgentDuring&&(!netRelief||t.coreDebt>=URGENT)){
     verdict='review';reason='urgent-debt-not-resolved-in-window';
   }else if(reserveExhausted){
     verdict='review';reason='competing-energy-deficit';
   }else reason=destinationRelief?'projected-destination-recovery':'no-deep-recovery-needed';
 }else if(plan.kind==='brief-task'&&(urgentDuring||reserveExhausted)){
   verdict='avoid';reason=urgentDuring?'core-risk-during-task':'insufficient-reserve-for-task';
 }else if(plan.kind!=='brief-task'&&(urgentDuring||reserveExhausted)){
   if(destinationRelief&&netRelief&&t.coreDebt<URGENT&&!reserveExhausted)
     reason='essential-action-with-projected-warming';
   else {verdict='review';reason='competing-physiological-risk';}
 }
 return {feasible:true,verdict,reason,urgentNow,urgentDuring,peakCoreDebt:peak,
   arrivalCoreDebt:arrivalDebt,projectedThermal:t,projectedBody:b,
   routeTicks,stayTicks,elapsed,firstCoreRelief,firstBelowUrgent,firstBelowRecovered,
   shiverDemand,ordinaryDemand,drawn,uncovered,reserveExhausted};
}
