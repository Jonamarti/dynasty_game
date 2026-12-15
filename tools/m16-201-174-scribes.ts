/** Current #201/#174 crosscheck: observe actual decisions and meal debits
 * in scribes on exact reviewed trees. Never change selection or RNG. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Brain} from '../src/sim/ai/Brain.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {hydrationOf,knowsPoisonous} from '../src/sim/core/Macros.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {markMatrixRun,runScenario,SCENARIOS,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const [arm,path]=process.argv.slice(2).filter(s=>s!=='--');
assert(arm&&path);
const scenario=SCENARIOS.scribes!;
assert.equal(scenario.config.seed,'scribes');
function canonical(report:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=report;
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
function actor(p:Person){
 return {id:p.id,action:p.action,order:p.order,band:p.bandId,alive:p.alive,
  targetItem:p.targetItemId,targetPerson:p.targetPersonId,targetSite:p.targetBuildingId,
  x:p.x,y:p.y,hunger:p.needs.hunger,thirst:p.needs.thirst,health:p.health,
  pack:p.inventory.entries().map(([id,n])=>[id,n]),knowsPoison:knowsPoisonous(p,'toxic_berries')};
}
const counters=['ate_toxic_wise','ate_toxic_unwise','poisoned_toxic_berries'] as const;
type Decision={tick:number;actor:ReturnType<typeof actor>;water:{x:number;y:number}|null;
 food:string|null;hydratingPack:{id:string;count:number;hydration:number;knownPoison:boolean}[];
 offers:{id:string;score:number}[];critical:number;selected:string|null;targetItem:string|null;allowed:string[]|null};
const decisions:Decision[]=[],meals:unknown[]=[];
const lastDecision=new Map<number,Decision>();
const totals:Record<string,number>={};
let thinking:Person|null=null,pending:Decision|null=null;
const score=Brain.prototype.score,think=Brain.prototype.think,execute=ActionSystem.prototype.execute;
markMatrixRun();
const clean=canonical(runScenario(scenario));
Brain.prototype.score=function(p,ctx,onResearch){
 const result=score.call(this,p,ctx,onResearch);
 if(thinking===p&&p.inventory.count('toxic_berries')>0&&knowsPoisonous(p,'toxic_berries')){
  const water=result.found.water;
  pending={tick:ctx.time.tick,actor:actor(p),water:water?{x:water.x,y:water.y}:null,
   food:result.found.foodToEat,hydratingPack:p.inventory.entries().map(([id,count])=>({
    id,count,hydration:hydrationOf(id,ctx.world.waterKind!==undefined),knownPoison:knowsPoisonous(p,id)
   })).filter(x=>x.count>0&&x.hydration>0),
   offers:result.scores.map(r=>({id:r.id,score:r.score})),critical:ctx.needs.criticalThreshold,
   selected:null,targetItem:null,allowed:null};
 }
 return result;
};
Brain.prototype.think=function(p,ctx,allowed){
 const previous=thinking,previousPending=pending;thinking=p;pending=null;
 try{
  const result=think.call(this,p,ctx,allowed);
  const observed=pending as Decision|null;
  if(observed){observed.selected=result;observed.targetItem=p.targetItemId;observed.allowed=allowed?[...allowed]:null;
   decisions.push(observed);lastDecision.set(p.id,observed);
  }else lastDecision.delete(p.id);
  return result;
 }finally{thinking=previous;pending=previousPending;}
};
ActionSystem.prototype.execute=function(p,ctx){
 const before=counters.map(k=>telemetry.get(k));
 const recipient=p.targetPersonId===null?undefined:ctx.peopleById.get(p.targetPersonId);
 const prior=p.action==='eat'||p.action==='give'?actor(p):null;
 const recipientPrior=prior&&recipient?actor(recipient):null;
 execute.call(this,p,ctx);
 const measured=Object.fromEntries(counters.map((k,i)=>[k,telemetry.get(k)-before[i]!]));
 for(const [k,n] of Object.entries(measured))totals[k]=(totals[k]??0)+n;
 if(Object.values(measured).some(n=>n!==0))meals.push({tick:ctx.tick,executorBefore:prior,
  executorAfter:actor(p),recipientBefore:recipientPrior,recipientAfter:recipient?actor(recipient):null,
  decision:lastDecision.get(p.id)??null,measured});
};
let observed:ReturnType<typeof canonical>;
try{observed=canonical(runScenario(scenario));}
finally{Brain.prototype.score=score;Brain.prototype.think=think;ActionSystem.prototype.execute=execute;}
assert.equal(stableJson(observed),stableJson(clean),'observer changed canonical report');
const telemetryTotals=Object.fromEntries(counters.map(k=>[k,observed.telemetry[k]??0]));
const unmatched=Object.fromEntries(counters.map(k=>[k,telemetryTotals[k]!-(totals[k]??0)]));
const checks=observed.checks.filter(c=>['the-wise-avoid-baneberries','research-is-social','the-watched-intervene',
 'the-hurt-are-tended','moods-move-choices','techs-are-refined','people-act-on-what-they-know',
 'population-persists','bodies-are-found','the-pregnant-are-spared'].includes(c.id));
const toxicChoices=decisions.filter(d=>d.selected==='eat'&&d.targetItem==='toxic_berries');
const invalidOffers=decisions.filter(d=>d.food===null&&d.offers.some(r=>r.id==='eat'&&r.score>0));
const result={arm,parity:true,checks,allChecks:observed.checks,telemetryTotals,executorTotals:totals,unmatched,
 meals,decisions,toxicChoices,invalidOfferCount:invalidOffers.length,firstInvalidOffers:invalidOffers.slice(0,4),
 final:observed.samples.at(-1),limit:'Exact same-arm canonical parity; executor contexts are not automatically meal recipients. Combined arm changes only the hydration Brain blob atop site candidate, not an integration or gate change.'};
writeFileSync(path,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({arm,parity:true,checks,telemetryTotals,executorTotals:totals,unmatched,
 mealCount:meals.length,meals,carrierDecisions:decisions.length,toxicChoices,invalidOfferCount:invalidOffers.length,
 firstInvalidOffers:invalidOffers.slice(0,2),final:result.final,limit:result.limit}));
