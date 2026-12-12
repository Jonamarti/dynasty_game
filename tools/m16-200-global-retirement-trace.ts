/** #200: observe the real global scenario planner, never change its decisions. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {BandSystem,type BandContext} from '../src/sim/systems/BandSystem.ts';
import {Simulation,type Band} from '../src/sim/core/Simulation.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {SCENARIOS,runScenario,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const scenarios=['scribes','stewards','generations'] as const;
const actionSet=new Set(['build','haul','dig','pile','gather','gather_for_site']);
type Mark={mark:number;day:number};
type Planner={siteProgress:Map<number,Mark>;planBuildings(band:Band,members:Person[],ctx:BandContext):void};
function snapshot(planner:Planner,band:Band,members:Person[],ctx:BandContext,sim:Simulation){
 return sim.buildings.filter(b=>b.ownerBandId===band.id).map(b=>({
  id:b.id,design:b.def.id,x:b.centerX,y:b.centerY,complete:b.complete,ruined:b.ruined,
  playerPlaced:b.playerPlaced,sponsor:b.sponsorId,backers:[...b.backers],progress:b.progress,
  delivered:b.delivered.entries().map(([id,count])=>[id,count]),
  earth:b.earth?.map(tile=>tile.progress)??null,
  mark:planner.siteProgress.get(b.id)?{...planner.siteProgress.get(b.id)!}:null,
  workers:members.filter(p=>p.targetBuildingId===b.id||p.resume?.buildingId===b.id).map(p=>({
   id:p.id,alive:p.alive,band:p.bandId,carriedBy:p.carriedBy,player:p.isPlayer,action:p.action,
   order:p.order,target:p.targetBuildingId,node:p.targetNodeId,pile:p.targetPileId,tree:p.targetTreeId,
   x:p.x,y:p.y,targetX:p.targetX,targetY:p.targetY,timer:p.actionTimer,workedTicks:p.workedTicks,
   hunger:p.needs.hunger,thirst:p.needs.thirst,fatigue:p.needs.fatigue,cold:p.needs.cold,
   pack:p.inventory.entries().map(([id,count])=>[id,count]),resume:structuredClone(p.resume),
   eligible:p.alive&&p.carriedBy===null&&p.bandId===b.ownerBandId&&
    ((p.targetBuildingId===b.id&&actionSet.has(p.action))||
    (p.resume!==null&&p.resume.expiresAt>=ctx.tick&&p.resume.buildingId===b.id&&actionSet.has(p.resume.action)))
  }))
 })).sort((a,b)=>a.id-b.id);
}
type Site=ReturnType<typeof snapshot>[number];
type Refund={id:number;before:boolean;after:boolean;listedAfter:boolean;delivered:Record<string,number>;returned:Record<string,number>;indexed:boolean};
type Row={tick:number;day:number;band:number;before:Site[];after:Site[];removed:number[];added:number[];refunds:Refund[]};
const interesting=new Set(['ate_toxic_wise','ate_toxic_unwise','poisoned_toxic_berries','hurt_person_days','tended_ticks','tended_to_health','property_deed_seen_by_owner','intervened','warned_off','restrain_won','help_called','materials_delivered','site_abandoned']);
type Decision={tick:number;actor:number;hunger:number;thirst:number;criticalThreshold:number;pack:[string,number][];water:{x:number;y:number}|null;food:string|null;offers:{id:string;score:number}[];ordered:boolean;allowed:string[]|null;selected:string|null;target:string|null};
type Event={tick:number|null;amount:number;executor:{id:number;action:string;plantLore:boolean;hunger:number;thirst:number;targetItem:string|null;targetPerson:number|null;pack:[string,number][];decision:Decision|null}|null};
function canonicalReport(report:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=report;
 // This one check is explicitly derived from the runner's wall clock.
 // Preserve every simulation-state/telemetry/check measurement otherwise.
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
function trial(name:typeof scenarios[number]){
 const scenario=SCENARIOS[name]!;
 assert(!scenario.world,'Expected original non-fixture scenario');
 const clean=canonicalReport(runScenario(scenario));
 const proto=BandSystem.prototype as unknown as Planner;
 const original=proto.planBuildings;
 const rows:Row[]=[];
 const totals:Record<string,number>={};
 const events:Record<string,Event[]>={};
 let active:Simulation|null=null,executor:Person|null=null,thinking:Person|null=null;
 const decisions=new Map<number,Decision>();
 const foodDecisions:Decision[]=[];
 const originalThink=Brain.prototype.think,originalScore=Brain.prototype.score;
 Brain.prototype.score=function(person,ctx,onResearch){
  const result=originalScore.call(this,person,ctx,onResearch);
  if(thinking===person&&person.knownTech.has('plant_lore')&&person.inventory.count('toxic_berries')>0){
   const water=result.found.water;
   decisions.set(person.id,{tick:ctx.time.tick,actor:person.id,hunger:person.needs.hunger,thirst:person.needs.thirst,
    criticalThreshold:ctx.needs.criticalThreshold,pack:person.inventory.entries().map(([id,n])=>[id,n]),
    water:water?{x:water.x,y:water.y}:null,food:result.found.foodToEat,
    offers:result.scores.slice(0,8).map(row=>({id:row.id,score:row.score})),ordered:person.order!==null,
    allowed:null,selected:null,target:null});
  }
  return result;
 };
 Brain.prototype.think=function(person,ctx,allowed){
  const old=thinking;thinking=person;decisions.delete(person.id);
  try{
   const selected=originalThink.call(this,person,ctx,allowed);
   const decision=decisions.get(person.id);
   if(decision){decision.selected=selected;decision.target=person.targetItemId;
    decision.allowed=allowed?[...allowed]:null;
    if(selected==='eat')foodDecisions.push({...decision});
   }
   return selected;
  }finally{thinking=old;}
 };
 const step=Simulation.prototype.step,execute=ActionSystem.prototype.execute,count=telemetry.count;
 Simulation.prototype.step=function(){const old=active;active=this;try{return step.call(this);}finally{active=old;}};
 ActionSystem.prototype.execute=function(p,ctx){const old=executor;executor=p;try{return execute.call(this,p,ctx);}finally{executor=old;}};
 telemetry.count=function(key,amount=1){
  count.call(this,key,amount);
  if(!this.isEnabled()||!interesting.has(key))return;
  totals[key]=(totals[key]??0)+amount;
  const list=events[key]??(events[key]=[]);
  if(list.length<12||key==='ate_toxic_wise')list.push({tick:active?.time.tick??null,amount,executor:executor?{
   id:executor.id,action:executor.action,plantLore:executor.knownTech.has('plant_lore'),
   hunger:executor.needs.hunger,thirst:executor.needs.thirst,targetItem:executor.targetItemId,
   targetPerson:executor.targetPersonId,pack:executor.inventory.entries().map(([id,n])=>[id,n]),
   decision:decisions.get(executor.id)??null}:null});
 };
 proto.planBuildings=function(band,members,ctx){
  const sim=active;assert(sim,'Planner must run inside real step');
  const before=snapshot(this,band,members,ctx,sim),refunds:Refund[]=[];
  const abandon=ctx.abandonSite;
  ctx.abandonSite=function(site){
   const delivered=Object.fromEntries(site.delivered.entries()),ids=new Set(sim.piles.map(p=>p.id));
   const registered=sim.buildingsById.get(site.id)===site;
   abandon.call(this,site);
   const piles=sim.piles.filter(p=>!ids.has(p.id)),returned:Record<string,number>={};
   for(const p of piles)for(const [id,n] of p.contents.entries())returned[id]=(returned[id]??0)+n;
   refunds.push({id:site.id,before:registered,after:sim.buildingsById.has(site.id),listedAfter:sim.buildings.includes(site),
    delivered,returned,indexed:piles.every(p=>sim.pilesById.get(p.id)===p)});
  };
  try{original.call(this,band,members,ctx);}finally{ctx.abandonSite=abandon;}
  const after=snapshot(this,band,members,ctx,sim);
  rows.push({tick:ctx.tick,day:ctx.day,band:band.id,before,after,refunds,
   removed:before.filter(a=>!after.some(b=>b.id===a.id)).map(a=>a.id),
   added:after.filter(a=>!before.some(b=>b.id===a.id)).map(a=>a.id)});
 };
 let observed:ReturnType<typeof canonicalReport>;
 try{observed=canonicalReport(runScenario(scenario));}
 finally{proto.planBuildings=original;Simulation.prototype.step=step;ActionSystem.prototype.execute=execute;telemetry.count=count;Brain.prototype.think=originalThink;Brain.prototype.score=originalScore;}
 const differences=Object.keys(clean).filter(key=>stableJson(clean[key as keyof typeof clean])!==stableJson(observed[key as keyof typeof observed]));
 assert.deepEqual(differences,[],'Instrumented deterministic report fields changed '+name);
 assert(rows.length>0,'Missing real planning calls '+name);
 for(const key of interesting)assert.equal(totals[key]??0,observed.telemetry[key]??0,'Exact event counter '+key);
 return {name,seed:observed.seed,steps:observed.stepsSimulated,checks:observed.checks,telemetry:observed.telemetry,rows,totals,events,foodDecisions,parity:true};
}
type Trial=ReturnType<typeof trial>;
function collect(path:string,name:string){
 assert(scenarios.some(n=>n===name),'Unknown scenario');
 const report=trial(name as typeof scenarios[number]);
 writeFileSync(path,JSON.stringify(report)+'\n');
 console.log(JSON.stringify({name,steps:report.steps,planningCalls:report.rows.length,parity:report.parity,
  removed:report.rows.reduce((n,r)=>n+r.removed.length,0),checks:report.checks.filter(c=>
   ['the-wise-avoid-baneberries','the-watched-intervene','the-hurt-are-tended','moods-move-choices','techs-are-refined','bands-take-sides'].includes(c.id))}));
}
function compare(aPath:string,bPath:string,out:string){
 const a=JSON.parse(readFileSync(aPath,'utf8')) as Trial,b=JSON.parse(readFileSync(bPath,'utf8')) as Trial;
 assert(a.parity&&b.parity);assert.equal(a.name,b.name);assert.equal(a.seed,b.seed);assert.equal(a.steps,b.steps);
 const changes=a.checks.flatMap(old=>{
  const next=b.checks.find(c=>c.id===old.id);
  return next&&(old.ok!==next.ok||!!old.skipped!==!!next.skipped)?[{old,next}]:[];
 });
 const physical=(sites:Site[])=>sites.map(({mark,workers,...rest})=>{void mark;void workers;return rest;});
 const mismatch=(f:(r:Row)=>unknown)=>{
  const length=Math.min(a.rows.length,b.rows.length);
  for(let i=0;i<length;i++){
   const x=a.rows[i]!,y=b.rows[i]!;
   if(stableJson(f(x))!==stableJson(f(y)))return {index:i,control:x,candidate:y};
  }
  return null;
 };
 const firstLedger=mismatch(r=>[r.tick,r.band,r.after.map(s=>[s.id,s.mark])]);
 const firstPhysical=mismatch(r=>[r.tick,r.band,physical(r.after),r.removed,r.added]);
 const old=firstLedger?.control,next=firstLedger?.candidate;
 const ledgerSites=old&&next?[...new Set([...old.after.map(s=>s.id),...next.after.map(s=>s.id)])]
  .filter(id=>stableJson(old.after.find(s=>s.id===id)?.mark??null)!==stableJson(next.after.find(s=>s.id===id)?.mark??null)):[];
 const witness=ledgerSites.map(id=>({id,controlBefore:old?.before.find(s=>s.id===id),candidateBefore:next?.before.find(s=>s.id===id),
  controlAfter:old?.after.find(s=>s.id===id),candidateAfter:next?.after.find(s=>s.id===id)}));
 const checkIds=['the-wise-avoid-baneberries','the-watched-intervene','the-hurt-are-tended','moods-move-choices','techs-are-refined','bands-take-sides'];
 const summary=(t:Trial)=>({checks:t.checks.filter(c=>checkIds.includes(c.id)),totals:t.totals,
  wiseMeals:t.events.ate_toxic_wise??[],foodDecisionCount:t.foodDecisions.length,
  knownToxicChoices:t.foodDecisions.filter(d=>d.target==='toxic_berries'),
  safeChoiceSamples:t.foodDecisions.filter(d=>d.target!=='toxic_berries').slice(0,20),refundCount:t.rows.flatMap(r=>r.refunds).length,
  refundAnomalies:t.rows.flatMap(r=>r.refunds).filter(e=>!e.before||e.after||e.listedAfter||!e.indexed||stableJson(e.delivered)!==stableJson(e.returned))});
 const result={scenario:a.name,changes,firstLedger,witness,firstPhysical,control:summary(a),candidate:summary(b),eventSamples:{control:a.events,candidate:b.events},
  limitation:'Authoritative membership and physical refunds; event executor is context, not necessarily meal recipient. Same-arm report parity, not proof of causal attribution for later outcomes.'};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({scenario:a.name,changes,
  firstLedger:old&&next?{tick:old.tick,band:old.band,equalBefore:stableJson(old.before)===stableJson(next.before),witness}:null,
  firstPhysical:firstPhysical&&{control:{tick:firstPhysical.control.tick,band:firstPhysical.control.band,removed:firstPhysical.control.removed,refunds:firstPhysical.control.refunds},
   candidate:{tick:firstPhysical.candidate.tick,band:firstPhysical.candidate.band,removed:firstPhysical.candidate.removed,refunds:firstPhysical.candidate.refunds}},
  control:result.control,candidate:result.candidate},null,2));
}
const [mode,a,b,c]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='collect'&&a&&b)collect(a,b);
else if(mode==='compare'&&a&&b&&c)compare(a,b,c);
else throw Error('Expected collect output scenario or compare original candidate output');
