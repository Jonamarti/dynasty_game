/** #200: observe the real global scenario planner, never change its decisions. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {BandSystem,type BandContext} from '../src/sim/systems/BandSystem.ts';
import type {Band} from '../src/sim/core/Simulation.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {SCENARIOS,runScenario,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const scenarios=['scribes','stewards'] as const;
const actionSet=new Set(['build','haul','dig','pile','gather','gather_for_site']);
type Mark={mark:number;day:number};
type Planner={siteProgress:Map<number,Mark>;planBuildings(band:Band,members:Person[],ctx:BandContext):void};
function snapshot(planner:Planner,band:Band,members:Person[],ctx:BandContext){
 return ctx.buildings.filter(b=>b.ownerBandId===band.id).map(b=>({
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
type Row={tick:number;day:number;band:number;before:Site[];after:Site[];removed:number[];added:number[]};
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
 proto.planBuildings=function(band,members,ctx){
  const before=snapshot(this,band,members,ctx);
  original.call(this,band,members,ctx);
  const after=snapshot(this,band,members,ctx);
  rows.push({tick:ctx.tick,day:ctx.day,band:band.id,before,after,
   removed:before.filter(a=>!after.some(b=>b.id===a.id)).map(a=>a.id),
   added:after.filter(a=>!before.some(b=>b.id===a.id)).map(a=>a.id)});
 };
 let observed:ReturnType<typeof canonicalReport>;
 try{observed=canonicalReport(runScenario(scenario));}
 finally{proto.planBuildings=original;}
 const differences=Object.keys(clean).filter(key=>stableJson(clean[key as keyof typeof clean])!==stableJson(observed[key as keyof typeof observed]));
 assert.deepEqual(differences,[],'Instrumented deterministic report fields changed '+name);
 assert(rows.length>0,'Missing real planning calls '+name);
 return {name,steps:observed.stepsSimulated,checks:observed.checks,telemetry:observed.telemetry,rows,parity:true};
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
 assert(a.parity&&b.parity);assert.equal(a.name,b.name);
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
 assert(firstLedger,'Expected an actual planner ledger difference '+a.name);
 const old=firstLedger.control,next=firstLedger.candidate;
 const ledgerSites=old.after.filter(s=>stableJson(s.mark)!==stableJson(next.after.find(t=>t.id===s.id)?.mark)).map(s=>s.id);
 const witness=ledgerSites.map(id=>({id,controlBefore:old.before.find(s=>s.id===id),candidateBefore:next.before.find(s=>s.id===id),
  controlAfter:old.after.find(s=>s.id===id),candidateAfter:next.after.find(s=>s.id===id)}));
 const status=(check:Report['checks'][number]|undefined)=>!check?'missing':check.skipped?'na':check.ok?'passed':'failed';
 const expected=a.name==='scribes'?[['the-wise-avoid-baneberries','failed'],['the-watched-intervene','failed']]:
  [['the-hurt-are-tended','na']];
 for(const [id,target] of expected){
  assert.equal(status(a.checks.find(c=>c.id===id)),'passed','Control must reproduce reported pass '+id);
  assert.equal(status(b.checks.find(c=>c.id===id)),target,'Candidate must reproduce reported adverse transition '+id);
 }
 const result={scenario:a.name,changes,firstLedger,witness,firstPhysical,
  limitation:'Matched real planner observations and exact same-arm report parity. Ledger difference and first planner physical difference are observed, not proof that one cancellation caused a later social/health outcome.'};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({scenario:a.name,changes,firstLedger:{tick:old.tick,band:old.band,
  equalBefore:stableJson(old.before)===stableJson(next.before),witness},
  firstPhysical:firstPhysical&&{control:{tick:firstPhysical.control.tick,band:firstPhysical.control.band,removed:firstPhysical.control.removed,added:firstPhysical.control.added},
   candidate:{tick:firstPhysical.candidate.tick,band:firstPhysical.candidate.band,removed:firstPhysical.candidate.removed,added:firstPhysical.candidate.added}}},null,2));
}
const [mode,a,b,c]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='collect'&&a&&b)collect(a,b);
else if(mode==='compare'&&a&&b&&c)compare(a,b,c);
else throw Error('Expected collect output scenario or compare original candidate output');
