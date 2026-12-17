/** #230 T2b. Read-only decision/execution join. Only initial autonomous
 * adults; no access to the scorer's private full/filtered pools or future paths.
 * A one-tick projection uses the already witnessed local environment, not a
 * forecast of arrival or future admission. No production imports, no RNG. */
import assert from 'node:assert/strict';
import {assessThermalPlan} from './m16-230-thermal-policy.mjs';
export const focused=a=>['sleep','rest','shelter'].includes(a);
const inc=(o,k)=>o[k]=(o[k]??0)+1;
const goal=r=>JSON.stringify([r.action,r.targetBuildingId??null,r.targetX??null,r.targetY??null]);
export function classify(r){
 const actual=r.action==='sleep'?r.events.sleeping+r.events.sleeping_open+r.events.sleeping_furniture:
   r.action==='rest'?r.events.rest:r.action==='shelter'?r.events.sheltering:0;
 assert(actual===0||actual===1,'unexpected recovery count');
 if(r.stops.length)return {actual,kind:r.stops[0].kind+':'+r.stops[0].reason};
 if(actual)return {actual,kind:r.afterAction==='idle'?'recovery-then-idle':'recovery'};
 return {actual,kind:r.moved?'moved-without-recovery':r.afterAction==='idle'?'idle-without-recorded-stop':'stationary-without-recovery'};
}
export function localProjection(r,sample,shadow){
 if(!sample||sample.tick!==r.tick||sample.x!==r.x||sample.y!==r.y||
    r.moved||sample.coldRate===0||!classify(r).actual)return null;
 const e=sample,clothing=Math.max(0,Math.min(1,1-(1-e.carried)/(1-e.torch)));
 const context={temperature:e.temperature,clothing,buildingShelter:e.buildingShelter,
   covered:e.buildingShelter>0,admitted:e.buildingShelter>0,hearth:e.hearth,torch:e.torch,
   wet:e.wet,swimming:e.swimming};
 return assessThermalPlan({body:shadow.energy,thermal:shadow.thermal,policy:shadow.policy,
   needFactor:e.hungerFactor,horizonTicks:1,plan:{kind:r.action==='shelter'?'warmth':r.action,
   known:true,reachable:true,available:true,executorFeasible:true,requiresRoof:false,
   route:[],stay:{ticks:1,context}}});
}
export function makeAudit(){
 const choices=new Map(),previous=new Map(),totals={},byAction={},witness={};
 const bucket=a=>byAction[a]??=( {});
 const example=(key,value)=>{const a=witness[key]??=[];if(a.length<8)a.push(value);};
 return {
  choice(c){
   if(!focused(c.action))return;
   inc(totals,'choices');inc(bucket(c.action),'choices');
   assert(!choices.has(c.actor),'unflushed same actor choice');
   choices.set(c.actor,c);
  },
  execute(r){
   const c=choices.get(r.actor);
   if(c){choices.delete(r.actor);if(c.tick===r.tick&&c.action===r.action){
    inc(totals,'matchedChoices');inc(bucket(r.action),'matchedChoices');
   }else{inc(totals,'unmatchedChoices');example('unmatched',{choice:c,execution:r});}}
   const prev=previous.get(r.actor);
   previous.delete(r.actor);
   if(prev&&prev.tick+1===r.tick){
    inc(totals,'nextTickAfterExit');inc(bucket(prev.action),'next:'+r.action);
    if(c&&c.tick===r.tick&&c.action===r.action&&goal(prev)===goal(r)&&!prev.moved){
     inc(totals,'sameGoalReselectedAfterStationaryExit');
     inc(bucket(r.action),'sameGoalReselectedAfterStationaryExit');
     example('repeat:'+r.action,{previous:prev,current:r,choice:c});
    }
   }
   if(!focused(r.action))return;
   const b=bucket(r.action),v=classify(r);
   inc(totals,'executions');inc(b,'executions');inc(b,v.kind);
   if(v.actual){inc(b,'recoveryTicks');if(r.coverage!==null&&r.coverage>0)inc(b,'recoveryWithPreNeedsCoverage');
    else if(r.coverage===0)inc(b,'recoveryWithoutPreNeedsCoverage');else inc(b,'recoveryUnknownPreNeedsCoverage');}
   if(r.coreDebt>=35)inc(b,'urgentCore');
   if(r.coreDebt>=35&&r.discomfort<15)inc(b,'urgentCoreLowSurface');
   if(r.projection){inc(b,'projectedLocalTicks');inc(b,'projection:'+r.projection.verdict+':'+r.projection.reason);}
   if(v.kind.startsWith('stop:')||v.kind.startsWith('abandon:')||r.afterAction==='idle'){
    previous.set(r.actor,r);
    example('exit:'+r.action+':'+v.kind,{execution:r,choice:c??null});
   }
   if(r.action==='shelter'&&v.actual&&r.coverage===0)example('shelter:noPreNeedsCoverage',{execution:r,choice:c??null});
  },
  endTick(){for(const c of choices.values()){inc(totals,'unmatchedChoices');example('unmatched',{choice:c,execution:null});}choices.clear();},
  result(){assert.equal(totals.choices??0,(totals.matchedChoices??0)+(totals.unmatchedChoices??0));
   return {totals,byAction,witness,scope:'initial autonomous adults; exact same-tick choice/execution and adjacent-tick exit/reselection; pre-needs physical protection is not necessarily a roof; top-six raw positive alternatives, not filtered feasibility; projection is stationary one hypothetical tick only'};}
 };
}
