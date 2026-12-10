/** #204: diagnose actual global hunters changes, not tune the historical seed.
 * Read-only real action observation and full same-arm report parity. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {weaponAmmoItem,weaponItemOf,techPower} from '../src/sim/knowledge/Tech.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS,runScenario,markMatrixRun,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const goods=['meat','hide','fat','bone','sinew'] as const;
const counters=['abandoned_projectile_ammo_missing','armed_hunt','hunt_missed','hunt_wounded','hunt_killed',
 'harvest_meat','harvest_hide','harvest_fat','harvest_bone','harvest_sinew'] as const;
function canonicalReport(report:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=report;
 // Time-based runner speed is the sole nondeterministic measurement.
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
function observe(p:Person,ctx:ActionContext,execute:()=>void){
 const quarry=p.targetAnimalId===null?undefined:ctx.animalsById.get(p.targetAnimalId);
 const preferred=weaponItemOf(p,true,false,2,quarry?.species??null),ammo=weaponAmmoItem(preferred);
 const ground=()=>Object.fromEntries(goods.map(id=>[id,
  [...ctx.pilesById.values()].reduce((n,pile)=>n+pile.contents.count(id),0)])) as Record<typeof goods[number],number>;
 const held=()=>Object.fromEntries(goods.map(id=>[id,p.inventory.count(id)])) as Record<typeof goods[number],number>;
 const before={tick:ctx.tick,actor:p.id,band:p.bandId,order:p.order,player:p.isPlayer,
  target:p.targetAnimalId,quarry:quarry?{id:quarry.id,species:quarry.species,x:quarry.x,y:quarry.y,health:quarry.health,alive:quarry.alive}:null,
  preferred,ammo,ammoHeld:ammo?p.inventory.count(ammo):null,boneKnowledge:techPower(p,'bone_working'),
  pack:p.inventory.entries(),equipment:structuredClone(p.equipment),load:p.carrying,capacity:p.carryCapacity,
  x:p.x,y:p.y,needs:{...p.needs},huntSkill:p.skills.hunt,ground:ground(),held:held()};
 const old=Object.fromEntries(counters.map(id=>[id,telemetry.get(id)])) as Record<typeof counters[number],number>;
 execute();
 const afterGround=ground(),afterHeld=held();
 const after={action:p.action,order:p.order,x:p.x,y:p.y,load:p.carrying,capacity:p.carryCapacity,
  equipment:structuredClone(p.equipment),pack:p.inventory.entries(),
  quarryHealth:quarry?.health??null,quarryAlive:quarry?.alive??null,
  indexed:quarry?ctx.animalsById.has(quarry.id):null,
  counts:Object.fromEntries(counters.map(id=>[id,telemetry.get(id)-old[id]])) as Record<typeof counters[number],number>,
  carried:Object.fromEntries(goods.map(id=>[id,afterHeld[id]-before.held[id]])) as Record<typeof goods[number],number>,
  ground:Object.fromEntries(goods.map(id=>[id,afterGround[id]-before.ground[id]])) as Record<typeof goods[number],number>};
 return {before,after};
}
type Event=ReturnType<typeof observe>;
function collect(out:string){
 markMatrixRun();
 const scenario=SCENARIOS.hunters!;assert.equal(scenario.steps,9000);assert.equal(scenario.config.seed,'bone');
 assert(!scenario.world);
 const clean=canonicalReport(runScenario(scenario));
 const original=ActionSystem.prototype.execute,events:Event[]=[];
 ActionSystem.prototype.execute=function(p,ctx){
  if(p.action==='hunt')events.push(observe(p,ctx,()=>original.call(this,p,ctx)));
  else original.call(this,p,ctx);
 };
 let observed:ReturnType<typeof canonicalReport>;
 try{observed=canonicalReport(runScenario(scenario));}
 finally{ActionSystem.prototype.execute=original;}
 const differences=Object.keys(clean).filter(key=>stableJson(clean[key as keyof typeof clean])!==stableJson(observed[key as keyof typeof observed]));
 assert.deepEqual(differences,[],'Instrumented deterministic report changed');
 assert(events.length>0);
 const total=(key:typeof counters[number])=>events.reduce((sum,e)=>sum+e.after.counts[key],0);
 for(const key of ['hunt_killed','hunt_wounded','hunt_missed'] as const)
  assert.equal(total(key),observed.telemetry[key]??0,'Observed actual hunting counters must reconcile '+key);
 const result={report:observed,events,parity:true};
 writeFileSync(out,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({scenario:observed.scenario,steps:observed.stepsSimulated,
  events:events.length,kills:total('hunt_killed'),missingAmmo:total('abandoned_projectile_ammo_missing'),parity:true}));
}
type Trial={report:ReturnType<typeof canonicalReport>;events:Event[];parity:true};
function compare(aPath:string,bPath:string,out:string){
 const a=JSON.parse(readFileSync(aPath,'utf8')) as Trial,b=JSON.parse(readFileSync(bPath,'utf8')) as Trial;
 assert(a.parity&&b.parity);assert.equal(a.report.scenario,'hunters');assert.equal(b.report.scenario,a.report.scenario);
 assert.equal(a.report.seed,b.report.seed);
 const status=(check:Report['checks'][number]|undefined)=>!check?'missing':check.skipped?'na':check.ok?'passed':'failed';
 const changed=a.report.checks.flatMap(old=>{
  const next=b.report.checks.find(c=>c.id===old.id);
  return next&&status(old)!==status(next)?[{id:old.id,old,next}]:[];
 });
 for(const [id,old,next] of [['children-are-taught','passed','na'],['trials-accumulate','passed','na'],['kills-are-butchered-for-bone','na','failed']]){
  assert.equal(status(a.report.checks.find(c=>c.id===id)),old,'Exact original '+id);
  assert.equal(status(b.report.checks.find(c=>c.id===id)),next,'Exact candidate '+id);
 }
 const index=a.events.findIndex((e,i)=>stableJson(e)!==stableJson(b.events[i]));
 assert(index>=0&&b.events[index],'Expected a first matched actual hunt difference');
 const old=a.events[index]!,next=b.events[index]!;
 assert.deepEqual(old.before,next.before,'First changed observed hunt inputs must match');
 assert.equal(old.after.counts.abandoned_projectile_ammo_missing,1);
 assert.equal(next.after.counts.abandoned_projectile_ammo_missing,0);
 assert(old.before.preferred&&old.before.ammo&&old.before.ammoHeld===0);
 assert(!old.before.player&&old.before.order===null);
 const physicalKills=(r:Trial)=>r.events.filter(e=>e.after.counts.hunt_killed>0).map(e=>({
  tick:e.before.tick,actor:e.before.actor,quarry:e.before.quarry,boneKnowledge:e.before.boneKnowledge,
  capacity:e.after.capacity,load:e.after.load,carried:e.after.carried,ground:e.after.ground,
  harvestBone:e.after.counts.harvest_bone,harvestSinew:e.after.counts.harvest_sinew,
  indexed:e.after.indexed}));
 const select=(r:Trial)=>Object.fromEntries(Object.entries(r.report.telemetry).filter(([id])=>
  /^(hunt_|armed_hunt|harvest_(bone|sinew|meat)|crafted_(needle|bone_point|fur_coat)|child_taught|taught|proven_|prototype_trial|birth|death|corpse_left|abandoned_projectile_ammo_missing)/.test(id)));
 const result={firstDifferentHunt:{index,control:old,candidate:next},changed,
  physicalKills:{control:physicalKills(a),candidate:physicalKills(b)},
  telemetry:{control:select(a),candidate:select(b)},
  populationSamples:{control:a.report.samples,candidate:b.report.samples},
  limitation:'Matched first observed hunt transaction and exact global check reproduction; not proof of causal attribution for later lessons, trials, deaths or crafting. Ground yields and carried-yield telemetry are separate evidence.'};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({firstDifferentHunt:result.firstDifferentHunt,changed,physicalKills:result.physicalKills,
  telemetry:result.telemetry,limitation:result.limitation},null,2));
}
const [mode,a,b,c]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='collect'&&a)collect(a);
else if(mode==='compare'&&a&&b&&c)compare(a,b,c);
else throw Error('Expected collect output or compare original candidate output');
