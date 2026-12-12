/** M16 #200: observe actual witness and care opportunities; never alter choices. */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Brain, type ScoredAction } from '../src/sim/ai/Brain.ts';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { ActionSystem, pressedByNeed } from '../src/sim/systems/ActionSystem.ts';
import { SocialSystem } from '../src/sim/social/SocialSystem.ts';
import { CAUGHT_MEMORY, INTERVENABLE, caughtOffender } from '../src/sim/social/Defence.ts';
import { needsTending, poisonGrade } from '../src/sim/entities/Body.ts';
import { techPower } from '../src/sim/knowledge/Tech.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import { SCENARIOS, runScenario, type Report } from './simcheck.ts';
import { stableJson } from './checkpoint-fingerprint.ts';

const scenarios = ['scribes', 'stewards'] as const;
type ScenarioName = typeof scenarios[number];
const responses = new Set(['warn','restrain','call_for_help','attack']);
const executedResponses = new Set(['warn','restrain','call_for_help','tend']);
const offers = ['caught_warn_offered','caught_capture_offered','caught_attack_offered',
  'caught_restrain_offered','caught_call_offered'];
const outcomes = ['intervened','tended_ticks','tended_to_health'];
const counts = (keys: string[]) => Object.fromEntries(keys.map(key => [key, telemetry.get(key)]));
function delta(before: Record<string,number>, keys: string[]) {
  return Object.fromEntries(keys.map(key => [key, telemetry.get(key)-(before[key]??0)]));
}
function actor(p: Person) {
  return {id:p.id,band:p.bandId,alive:p.alive,child:p.isChild,carriedBy:p.carriedBy,
    player:p.isPlayer,x:p.x,y:p.y,action:p.action,timer:p.actionTimer,
    order:p.order!==null,commitment:p.commitment?.action??null,health:p.health,
    needs:{...p.needs},caughtId:p.caughtId,caughtTick:p.caughtTick,
    warnedOffId:p.warnedOffId,warnedOffTick:p.warnedOffTick,
    plantLore:p.knownTech.has('plant_lore'),herbalism:p.knownTech.has('herbalism'),
    herbalPower:techPower(p,'herbalism')};
}
type Witness = ReturnType<typeof actor> & {sight:number;registered:boolean};
type Deed = {id:number;tick:number;type:string;offender:number;owner:number;witnesses:Witness[]};
type Decision = {
  tick:number; actor:ReturnType<typeof actor>; caught:number|null; deedIds:number[];
  offenderVisible:boolean; offenderKin:number|null; pressed:boolean; allowed:string[]|null;
  scores:ScoredAction[]; responseRows:ScoredAction[]; rawOffers:Record<string,number>;
  warnTarget:number|null; restrainTarget:number|null; attackTarget:number|null; attackRoute:string;
  careCandidates:number[]; patient:number|null; tendOffered:boolean;
  selected:string|null; selectedTarget:number|null;
};
type Execution = {
  tick:number;actor:number;action:string;target:number|null;deedIds:number[];
  timer:number;afterAction:string;afterTimer:number;outcomes:Record<string,number>;
  stops:{actor:number;action:string;reason:string}[];
};
function canonical(report: Report) {
  const {wallClockMs,stepsPerSecond,checks,...rest}=report;
  void wallClockMs;void stepsPerSecond;
  return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
function trial(name: ScenarioName) {
  const scenario=SCENARIOS[name]!;
  assert(!scenario.world,'expected original non-fixture scenario');
  const clean=canonical(runScenario(scenario));
  const deeds:Deed[]=[], decisions:Decision[]=[], executions:Execution[]=[];
  const links=new Map<string,number[]>();
  const linkKey=(witness:number,offender:number,tick:number)=>[witness,offender,tick].join(':');
  function deedIds(p:Person,tick:number) {
    const offender=caughtOffender(p,tick);
    return offender===null?[]:[...(links.get(linkKey(p.id,offender,p.caughtTick))??[])];
  }
  const transitions:{tick:number;state:unknown}[]=[];
  let previousState='';
  let herbHolderTicks=0, herbPowerTicks=0, plantLoreTicks=0;
  let thinking:Person|null=null, current:Decision|null=null;
  const originalEmit=SocialSystem.prototype.emit, originalThink=Brain.prototype.think;
  const originalScore=Brain.prototype.score, originalExecute=ActionSystem.prototype.execute;
  const originalStep=Simulation.prototype.step;

  SocialSystem.prototype.emit=function(...args:Parameters<SocialSystem['emit']>) {
    const [type,offender,target,,tick,peopleHash,sightRadius,,ownerBandId,bandNudge=true]=args;
    const before=telemetry.get('property_deed_seen_by_owner');
    // Match emit's ownerSaw loop exactly (including children); the telemetry
    // counter is the authority for whether this is in the historical denominator.
    const possible=target===null&&ownerBandId!==undefined&&ownerBandId!==offender.bandId&&bandNudge;
    const witnesses=possible?peopleHash.queryRadius(offender.x,offender.y,sightRadius)
      .filter(p=>p.alive&&p.id!==offender.id&&p.bandId===ownerBandId)
      .map(p=>({p,sight:this.observerSight?.(p)??sightRadius}))
      .filter(({p,sight})=>Math.hypot(p.x-offender.x,p.y-offender.y)<=sight)
      .map(({p,sight})=>({p,before:actor(p),sight})):[];
    const event=originalEmit.apply(this,args);
    const increment=telemetry.get('property_deed_seen_by_owner')-before;
    if(increment) {
      assert.equal(increment,1);
      assert(ownerBandId!==undefined&&witnesses.length>0,'unmatched owner observation');
      const observed=witnesses.map(({p,before:state,sight})=>{
        const registered=INTERVENABLE.has(type)&&!state.child&&p.caughtId===offender.id&&p.caughtTick===tick;
        if(registered) {
          const key=linkKey(p.id,offender.id,tick);
          links.set(key,[...(links.get(key)??[]),event.id]);
        }
        return {...state,sight,registered};
      });
      deeds.push({id:event.id,tick,type,offender:offender.id,owner:ownerBandId,witnesses:observed});
    }
    return event;
  };

  Brain.prototype.think=function(person,ctx,allowed) {
    const oldThinking=thinking,oldCurrent=current;
    thinking=person;current=null;
    try {
      const selected=originalThink.call(this,person,ctx,allowed);
      const captured=current as Decision|null;
      if(captured) {
        captured.selected=selected;captured.selectedTarget=person.targetPersonId;
        captured.allowed=allowed?[...allowed]:null;
        decisions.push(captured);
      }
      return selected;
    } finally { thinking=oldThinking;current=oldCurrent; }
  };
  Brain.prototype.score=function(person,ctx,onResearch) {
    const caught=caughtOffender(person,ctx.time.tick);
    const observe=thinking===person&&(caught!==null||techPower(person,'herbalism')>0);
    const before=observe?counts(offers):null;
    const state=observe?actor(person):null;
    const result=originalScore.call(this,person,ctx,onResearch);
    if(observe&&before&&state) {
      const neighbours=ctx.peopleHash.queryRadius(person.x,person.y,ctx.sightRadius)
        .filter(p=>p.alive&&p.id!==person.id&&ctx.world.sameRegion(person.x,person.y,p.x,p.y));
      const offender=neighbours.find(p=>p.id===caught);
      // Mirror the current scorer's patient eligibility only. It is not
      // proof that a healer is free to travel or will choose the action.
      const patients=state.herbalPower>0?neighbours.filter(p=>p.bandId===person.bandId&&
        (p.health<80||needsTending(p.body)||(poisonGrade(p.conditions)>0&&person.inventory.has('herbs')))):[];
      current={tick:ctx.time.tick,actor:state,caught,deedIds:deedIds(person,ctx.time.tick),
        offenderVisible:!!offender,offenderKin:offender?ctx.relationships.kinship(person.id,offender.id):null,
        pressed:pressedByNeed(person,ctx.needs.workLimits),allowed:null,
        scores:result.scores.slice(0,8).map(row=>({...row})),
        responseRows:result.scores.filter(row=>responses.has(row.id)).map(row=>({...row})),
        rawOffers:delta(before,offers),
        warnTarget:result.found.intruder?.id??null,restrainTarget:result.found.restrainee?.id??null,
        attackTarget:result.found.foe?.id??null,attackRoute:result.found.attackRoute,
        careCandidates:patients.map(p=>p.id),patient:result.found.patient?.id??null,
        tendOffered:result.scores.some(r=>r.id==='tend'),selected:null,selectedTarget:null};
    }
    return result;
  };

  ActionSystem.prototype.execute=function(person,ctx) {
    if(!executedResponses.has(person.action)) return originalExecute.call(this,person,ctx);
    const before=counts(outcomes), action=person.action,target=person.targetPersonId,timer=person.actionTimer;
    const linked=deedIds(person,ctx.tick);
    const stops:Execution['stops']=[];
    const onStopped=ctx.onStopped;
    ctx.onStopped=function(p,a,reason){stops.push({actor:p.id,action:a,reason});onStopped.call(this,p,a,reason);};
    try { return originalExecute.call(this,person,ctx); }
    finally {
      ctx.onStopped=onStopped;
      const changes=delta(before,outcomes);
      if(stops.length||person.action!==action||Object.values(changes).some(Boolean))
        executions.push({tick:ctx.tick,actor:person.id,action,target,deedIds:linked,timer,
          afterAction:person.action,afterTimer:person.actionTimer,outcomes:changes,stops});
    }
  };

  Simulation.prototype.step=function(...args:Parameters<Simulation['step']>) {
    const result=originalStep.apply(this,args);
    if(name==='stewards') {
      const living=this.livingPeople();
      const plant=living.filter(p=>p.knownTech.has('plant_lore')).map(p=>p.id);
      const herbal=living.filter(p=>p.knownTech.has('herbalism')).map(p=>p.id);
      const capable=living.filter(p=>techPower(p,'herbalism')>0).map(p=>p.id);
      const ideas=living.flatMap(p=>p.ideas.filter(idea=>idea.tech==='herbalism')
        .map(idea=>({id:p.id,stage:idea.stage})));
      plantLoreTicks+=plant.length;herbHolderTicks+=herbal.length;herbPowerTicks+=capable.length;
      const state={plant,herbal,capable,ideas,globalHerbal:this.knownTech.has('herbalism')};
      const key=stableJson(state);
      if(key!==previousState){transitions.push({tick:this.time.tick,state});previousState=key;}
    }
    return result;
  };

  let observed:ReturnType<typeof canonical>;
  try { observed=canonical(runScenario(scenario)); }
  finally {
    SocialSystem.prototype.emit=originalEmit;Brain.prototype.think=originalThink;
    Brain.prototype.score=originalScore;ActionSystem.prototype.execute=originalExecute;
    Simulation.prototype.step=originalStep;
  }
  const differences=Object.keys(clean).filter(k=>stableJson(clean[k as keyof typeof clean])!==stableJson(observed[k as keyof typeof observed]));
  assert.deepEqual(differences,[],'observer changed deterministic report');
  assert.equal(deeds.length,observed.telemetry.property_deed_seen_by_owner??0,'deed census must equal original counter');
  for(const key of outcomes)assert.equal(executions.reduce((n,e)=>n+(e.outcomes[key]??0),0),observed.telemetry[key]??0,'executor census '+key);

  const linkedSummary=deeds.map(deed=>{
    const ds=decisions.filter(d=>d.deedIds.includes(deed.id));
    const es=executions.filter(e=>e.deedIds.includes(deed.id));
    const offer=ds.filter(d=>Object.values(d.rawOffers).some(Boolean));
    const selected=ds.filter(d=>d.selected==='call_for_help'||
      (d.selected!==null&&responses.has(d.selected)&&d.selectedTarget===deed.offender));
    return {id:deed.id,tick:deed.tick,type:deed.type,ownerWitnesses:deed.witnesses.length,
      registered:deed.witnesses.filter(w=>w.registered).length,thinks:ds.length,
      visibleThinks:ds.filter(d=>d.offenderVisible).length,pressedThinks:ds.filter(d=>d.pressed).length,
      rawOfferThinks:offer.length,selectedThinks:selected.length,
      interventionExecutions:es.filter(e=>(e.outcomes.intervened??0)>0).length,
      ambiguous:ds.some(d=>d.deedIds.length>1)||es.some(e=>e.deedIds.length>1)};
  });
  const care=decisions.filter(d=>d.actor.herbalPower>0);
  const summary={scenario:name,parity:true,steps:observed.stepsSimulated,
    checks:observed.checks.filter(c=>['the-watched-intervene','the-hurt-are-tended'].includes(c.id)),
    counts:{deeds:deeds.length,withRegisteredAdult:linkedSummary.filter(d=>d.registered>0).length,
      withThink:linkedSummary.filter(d=>d.thinks>0).length,withVisibleThink:linkedSummary.filter(d=>d.visibleThinks>0).length,
      withRawOffer:linkedSummary.filter(d=>d.rawOfferThinks>0).length,withSelected:linkedSummary.filter(d=>d.selectedThinks>0).length,
      withLinkedIntervention:linkedSummary.filter(d=>d.interventionExecutions>0).length,
      ambiguousDeeds:linkedSummary.filter(d=>d.ambiguous).length,
      unlinkedInterventions:executions.filter(e=>e.deedIds.length===0).reduce((n,e)=>n+(e.outcomes.intervened??0),0),
      interventions:observed.telemetry.intervened??0},
    care:{plantLoreTicks,herbHolderTicks,herbPowerTicks,
      knowledgeTransitions:transitions.length,firstCapableThink:care[0]?.tick??null,
      capableThinks:care.length,withPatient:care.filter(d=>d.careCandidates.length>0).length,
      withUnpressedPatient:care.filter(d=>!d.pressed&&d.careCandidates.length>0).length,
      offered:care.filter(d=>d.tendOffered).length,selected:care.filter(d=>d.selected==='tend').length,
      tendedTicks:observed.telemetry.tended_ticks??0,recoveries:observed.telemetry.tended_to_health??0,
      hurtPersonDays:observed.telemetry.hurt_person_days??0},
    limits:'Historical numerator is not unique matched deeds. Exact caught actor/tick links may be overwritten or ambiguous; raw offers can be filtered later, visibility does not prove a path. Living knowledge/power sampled after steps; no new balance or gate.'};
  return {summary,deeds,linkedSummary,decisions,executions,transitions,checks:observed.checks,telemetry:observed.telemetry};
}
const [mode,a,b,c]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='collect'&&a&&b) {
  assert(scenarios.some(n=>n===b),'unknown scenario');
  const report=trial(b as ScenarioName);
  writeFileSync(a,JSON.stringify(report)+'\n');
  console.log(JSON.stringify(report.summary,null,2));
} else if(mode==='compare'&&a&&b&&c) {
  type Trial=ReturnType<typeof trial>;
  const control=JSON.parse(readFileSync(a,'utf8')) as Trial;
  const candidate=JSON.parse(readFileSync(b,'utf8')) as Trial;
  assert.equal(control.summary.scenario,candidate.summary.scenario);
  assert.equal(control.summary.steps,candidate.summary.steps);
  const summary={control:control.summary,candidate:candidate.summary,
    changedChecks:control.checks.flatMap(old=>{
      const next=candidate.checks.find(check=>check.id===old.id);
      return next&&(old.ok!==next.ok||!!old.skipped!==!!next.skipped)?[{old,next}]:[];
    })};
  writeFileSync(c,JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify(summary,null,2));
} else throw Error('Expected collect output scenario or compare original candidate output');
