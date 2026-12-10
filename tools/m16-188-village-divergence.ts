/** #188: replay the exact village_with_crafts recipe without relaxing its
 * minimum population. Record the outcome even if the historical fixture
 * aborts. Observation only; no changed config, RNG, or chosen action. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {FIXTURE_RECIPES} from './fixtures.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

const [arm,mode,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(arm==='control'||arm==='candidate');assert(mode==='clean'||mode==='observed');assert(output);
const recipe=FIXTURE_RECIPES.find(r=>r.name==='village_with_crafts')!;
assert(recipe.scenario==='labour'&&recipe.seed==='foreman'&&recipe.steps===12000&&recipe.minAlive===12);
const scenario=SCENARIOS[recipe.scenario]!;
const config={...scenario.config,seed:recipe.seed};
// Keep this preparation identical to fixtures.ts:createRecipeWorld.
const sim=scenario.create?.(config)??new Simulation(config);
scenario.setup?.(sim);
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const internal=sim as unknown as {brain:Brain;actionSystem:ActionSystem;cleanupDead():void;registerBirth(child:Person,mother:Person,father:Person|null):void};
const {brain,actionSystem}=internal;
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
const initial=canonical(),initialPopulation=sim.livingPeople().length;
const target=(p:Person)=>[p.targetPersonId,p.targetBuildingId,p.targetNodeId,p.targetPileId,p.targetItemId,p.targetItemCount,p.targetX,p.targetY];
const physical=(p:Person)=>({id:p.id,alive:p.alive,band:p.bandId,x:p.x,y:p.y,action:p.action,
 order:p.order,target:target(p),health:p.health,needs:{...p.needs},pack:p.inventory.entries(),
 mother:p.motherId,father:p.fatherId,children:[...p.childIds],cause:p.causeOfDeath});
const decisions:{tick:number;actor:number;allowed:string[]|null;chosen:string|null;before:ReturnType<typeof physical>;
 after:ReturnType<typeof physical>;dependentHunger:number;scores:unknown;childHunger:{id:number;hunger:number;alive:boolean}[]}[]=[];
const transfers:{tick:number;actor:number;action:string;target:ReturnType<typeof target>;
 before:ReturnType<typeof physical>;after:ReturnType<typeof physical>;
 stockBefore:ReturnType<Person['inventory']['entries']>|null;
 stockAfter:ReturnType<Person['inventory']['entries']>|null;
 recipientBefore:ReturnType<typeof physical>|null;recipientAfter:ReturnType<typeof physical>|null}[]=[];
const daily:{tick:number;day:number;hash:string;alive:number;children:number;deaths:{id:number;cause:string|null}[];
 meanHunger:number;meanThirst:number;meanHealth:number;totalStoredFood:number;events:Record<string,number>}[]=[];
const deathLog:{tick:number;person:ReturnType<typeof physical>}[]=[];
const seenDead=new Set(sim.people.filter(p=>!p.alive).map(p=>p.id));
const births:{tick:number;id:number;mother:number;father:number|null}[]=[];
const cleanupDead=internal.cleanupDead.bind(sim),registerBirth=internal.registerBirth.bind(sim);
function sample(){
 const living=sim.livingPeople(),mean=(read:(p:Person)=>number)=>living.length?living.reduce((n,p)=>n+read(p),0)/living.length:0;
 daily.push({tick:sim.time.tick,day:sim.time.day,hash:canonical(),alive:living.length,
  children:living.filter(p=>p.isChild).length,deaths:sim.people.filter(p=>!p.alive).map(p=>({id:p.id,cause:p.causeOfDeath})),
  meanHunger:mean(p=>p.needs.hunger),meanThirst:mean(p=>p.needs.thirst),meanHealth:mean(p=>p.health),
  totalStoredFood:sim.buildings.reduce((n,b)=>n+b.store.entries().reduce((s,[id,count])=>
   s+(['berries','grain','meat','fish','roasted_meat','roasted_fish'].includes(id)?count:0),0),0),
  events:telemetry.snapshot()});
}
if(mode==='observed'){
 // Capture actual dead actors before cleanup removes them from the live
 // array. The earlier post-step observation never saw any of those deaths.
 internal.cleanupDead=function(){
  for(const p of sim.people)if(!p.alive&&!seenDead.has(p.id)){
   seenDead.add(p.id);deathLog.push({tick:sim.time.tick,person:physical(p)});
  }
  cleanupDead();
 };
 internal.registerBirth=function(child,mother,father){
  registerBirth(child,mother,father);
  births.push({tick:sim.time.tick,id:child.id,mother:mother.id,father:father?.id??null});
 };
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const before=physical(p),dependentHunger=ctx.dependentHunger(p);
  const children=p.childIds.map(id=>ctx.peopleById.get(id)).filter((c):c is Person=>!!c)
   .map(c=>({id:c.id,hunger:c.needs.hunger,alive:c.alive}));
  const chosen=think(p,ctx,allowed);
  decisions.push({tick:ctx.time.tick,actor:p.id,allowed:allowed?[...allowed]:null,chosen,before,after:physical(p),
   dependentHunger,childHunger:children,
   scores:chosen==='take'||dependentHunger>=30?structuredClone(lastScores.get(p.id)??[]):null});
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  if(p.action!=='take'&&p.action!=='give'&&p.action!=='feed'&&p.action!=='eat'&&p.action!=='store'){
   execute(p,ctx);return;
  }
  const action=p.action,aim=target(p),before=physical(p);
  const b=p.targetBuildingId===null?null:sim.buildingsById.get(p.targetBuildingId)??null;
  const r=p.targetPersonId===null?null:sim.peopleById.get(p.targetPersonId)??null;
  const stockBefore=b?.store.entries()??null,recipientBefore=r?physical(r):null;
  execute(p,ctx);
  const after=physical(p),stockAfter=b?.store.entries()??null,recipientAfter=r?physical(r):null;
  if(stableJson(before.pack)!==stableJson(after.pack)||before.needs.hunger!==after.needs.hunger||
   stableJson(stockBefore)!==stableJson(stockAfter)||recipientBefore?.needs.hunger!==recipientAfter?.needs.hunger)
   transfers.push({tick:ctx.tick,actor:p.id,action,target:aim,before,after,stockBefore,stockAfter,recipientBefore,recipientAfter});
 };
}
telemetry.reset();telemetry.enable();
try{
 sample();
 for(let i=0;i<recipe.steps;i++){
  sim.step();
  if((i+1)%sim.config.time.ticksPerDay===0||i+1===recipe.steps)sample();
 }
 const final=canonical(),alive=sim.livingPeople().length;
 const result={arm,mode,recipe,initial,final,initialPopulation,alive,
  fixtureEligible:alive>=recipe.minAlive,daily,decisions,transfers,deathLog,births,telemetry:telemetry.snapshot()};
 writeFileSync(output,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({arm,mode,initial,final,initialPopulation,alive,
  fixtureEligible:result.fixtureEligible,decisions:decisions.length,transfers:transfers.length,
  deaths:deathLog.length,births:births.length,recipe}));
}finally{internal.cleanupDead=cleanupDead;internal.registerBirth=registerBirth;brain.think=think;actionSystem.execute=execute;telemetry.disable();telemetry.reset();}
