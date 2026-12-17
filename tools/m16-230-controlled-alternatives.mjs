/** #230 T2b.2: prepared, same-state executor alternatives. The staging
 * pattern is derived from #91 and #228; real execute, no mocked executor,
 * movement, intake, fatigue recovery, or shadow credit. Not an autonomous
 * selection test; direct single execution calls do not advance the world clock.
 */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {SpatialHash} from '../src/sim/core/SpatialHash.ts';
import {Building,BUILDINGS} from '../src/sim/entities/Building.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {coversShelter,hasRoomFor} from '../src/sim/ai/Occupancy.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {createShadow,meal,executed,close} from './m16-229-shadow-ledger.mjs';
import {createBody} from './m16-body-energy.mjs';
import {createHydration} from './m16-hydration.mjs';
import {createSleepState} from './m16-sleep-debt.mjs';
import {assessThermalPlan} from './m16-230-thermal-policy.mjs';
const output=process.argv.slice(2).filter(s=>s!=='--')[0];assert(output);
function fixture({hunger,thirst,reserveDays,water,food=true,well=false}){
 const sim=new Simulation({seed:'m16-shelter-intake',world:{width:48,height:48,predators:0,gameHerds:0},population:{bands:1,peoplePerBand:4}});
 const p=sim.livingPeople().find(p=>!p.isChild);assert(p);
 const brain=sim.brain,actions=sim.actionSystem,score=brain.score,execute=actions.execute;
 let ctx,act;
 brain.score=function(person,c,...args){if(person===p)ctx=c;return score.call(this,person,c,...args);};
 actions.execute=function(person,c){if(person===p)act=c;return execute.call(this,person,c);};
 try{for(let i=0;i<sim.config.thinkInterval*3&&(!ctx||!act);i++)sim.step();}
 finally{brain.score=score;actions.execute=execute;}
 assert(ctx&&act,'did not observe real contexts');
 p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.isPlayer=false;p.order=null;
 p.job=null;p.householdId=null;p.spouseId=null;p.childIds=[];p.pregnant=false;
 p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,48);
 p.placeMemory.observe(p.x,p.y,Math.hypot(sim.world.width,sim.world.height),ctx.time.day);
 for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
 p.equipment={};p.knownTech.add('plant_lore');if(food)p.inventory.add('berries',2);
 p.needs.hunger=hunger;p.needs.thirst=thirst;p.needs.cold=98;p.needs.fatigue=99;p.needs.company=0;
 const def=BUILDINGS.lean_to;
 const hut=new Building(def,p.x-def.width/2+.5,p.y-def.height/2+.5,p.bandId,sim.ids);
 hut.complete=true;hut.durability=def.workTicks;
 const buildings=[hut];
 if(well){
  const spot=[{x:p.x+3,y:p.y},{x:p.x-3,y:p.y},{x:p.x,y:p.y+3},{x:p.x,y:p.y-3}]
   .find(q=>sim.world.isWalkable(q.x,q.y)&&sim.world.sameRegion(p.x,p.y,q.x,q.y));
  assert(spot,'no nearby land for staged well');
  const d=BUILDINGS.well,b=new Building(d,spot.x-d.width/2+.5,spot.y-d.height/2+.5,p.bandId,sim.ids);
  b.complete=true;b.durability=d.workTicks;buildings.push(b);
 }
 const buildingsById=new Map(buildings.map(b=>[b.id,b])),peopleById=new Map([[p.id,p]]);
 const buildingHash=new SpatialHash(),peopleHash=new SpatialHash();
 for(const b of buildings)buildingHash.insert(b);peopleHash.insert(p);
 assert(coversShelter(hut,p)&&hasRoomFor(hut,p,peopleHash),'fixture requires physical admitted protection');
 const shoreHash=new SpatialHash(),motivation={...ctx.motivation,nightSleep:false};
 const brainCtx={...ctx,motivation,choiceSpread:0,buildings,buildingsById,buildingHash,peopleById,peopleHash,
  householdsById:new Map(),chiefByBand:new Map(),homes:new Map([[p.bandId,{x:p.x,y:p.y}]]),sabotageCandidatesByBand:new Map(),
  nodeHash:new SpatialHash(),treeHash:new SpatialHash(),animalHash:new SpatialHash(),pileHash:new SpatialHash(),pilesById:new Map(),
  shoreHash,freshShoreHash:shoreHash,dependentHunger:()=>0,starvingSeen:()=>null};
 const stopped=[];
 const actionCtx={...act,motivation,buildingsById,peopleById,peopleHash,buildingHash,householdsById:new Map(),
  onStopped:(person,action,reason)=>stopped.push({actor:person.id,action,reason})};
 const s=createShadow({hunger,thirst,ticksPerDay:sim.config.time.ticksPerDay,hungerRate:sim.config.needs.hungerRate});
 s.energy=createBody({reserveDays,hunger},s.policy);s.water=createHydration({water,thirst});
 s.sleep=createSleepState({sleepDebt:24,effortFatigue:12});
 const t={discomfort:80,coreDebt:45};
 return {sim,p,brain,actions,brainCtx,actionCtx,hut,stopped,s,t};
}
function run(label,settings,action){
 const {sim,p,brain,actions,brainCtx,actionCtx,hut,stopped,s,t}=fixture(settings);
 const before={needs:{...p.needs},food:p.inventory.count('berries'),position:[p.x,p.y],
  energy:{...s.energy},water:{...s.water},sleep:{...s.sleep}};
 const scored=brain.score(p,brainCtx);
 const offer=scored.scores.find(r=>r.id===action)?.score??0;
 if(action==='eat'&&settings.food)assert(offer>0,'expected a real scored carried meal');
 if(action==='drink')assert(offer>0&&scored.found.water!==null,'expected known water offer');
 p.action=action;
 if(action==='sleep'||action==='shelter'||action==='rest'){
  p.targetBuildingId=hut.id;p.targetX=hut.centerX;p.targetY=hut.centerY;
 }else if(action==='eat'){p.targetItemId='berries';}
 else if(action==='drink'){
  // Staged local drinking within the executor's actual source margin.
  // Does not assert the Brain's target or path would arrive here.
  p.targetX=p.x;p.targetY=p.y;
 }
 const events=[],orig=telemetry.count;
 telemetry.reset();telemetry.enable();
 telemetry.count=function(key,n=1){
  if(key.startsWith('lab229:')){
   const e=JSON.parse(key.slice(7));assert.equal(e.actor,p.id);assert.equal(e.kind,'meal');events.push(e);return;
  }
  return orig.call(this,key,n);
 };
 let raw;
 try{actions.execute(p,actionCtx);raw=telemetry.snapshot();}
 finally{telemetry.count=orig;telemetry.disable();telemetry.reset();}
 for(const e of events)meal(s,e);
 const actualSleep=(raw.sleeping??0)+(raw.sleeping_open??0)+(raw.sleeping_furniture??0);
 const actualRest=raw.rest??0,actualShelter=raw.sheltering??0,fresh=raw.drink_fresh??0;
 assert(actualSleep<=1&&actualRest<=1&&fresh<=1);
 // The action executor really ran once. No NeedsSystem elapsed tick has been
 // injected: only actual meal/drink and recovery-phase events enter the shadow.
 executed(s,{phase:actualSleep?'sleep':actualRest?'rest':'awake',fresh:fresh>0,salt:(raw.drink_sea??0)>0,quality:raw.homes_sleep_recovery_effective_quality_sum??0});
 close(s.energy.reserve-s.energy.debt,before.energy.reserve-before.energy.debt+s.totals.energyCredit-s.totals.energyOverflow);
 close(s.water.water,before.water.water+s.totals.waterCredit-s.totals.waterOverflow-s.totals.waterLost);
 const samePosition=p.x===before.position[0]&&p.y===before.position[1];
 const cover=coversShelter(hut,p)&&hasRoomFor(hut,p,actionCtx.peopleHash);
 const projection=samePosition&&cover?assessThermalPlan({body:s.energy,thermal:t,policy:s.policy,horizonTicks:1,
  plan:{kind:'warmth',known:true,reachable:true,available:true,executorFeasible:true,requiresRoof:true,route:[],
   stay:{ticks:1,context:{temperature:sim.time.temperature,clothing:0,buildingShelter:hut.def.shelter,covered:true,admitted:true,
    hearth:0,torch:0,wet:(p.wet??0)>0,swimming:false}}}}):null;
 return {label,action,offer,before,after:{needs:{...p.needs},food:p.inventory.count('berries'),position:[p.x,p.y],action:p.action,
  energy:s.energy,water:s.water,sleep:s.sleep},events,actualSleep,actualRest,actualShelter,fresh,stopped,samePosition,cover,
  projection,scope:'prepared real executor call; no full-world clock, no autonomous choice, one additional hypothetical warmth tick'};
}
const hunger={hunger:60,thirst:0,reserveDays:1,water:100,food:true};
const thirsty={hunger:0,thirst:60,reserveDays:5,water:0,food:true,well:true};
const calm={hunger:0,thirst:0,reserveDays:5,water:100,food:true};
const rows=[];
const add=(label,settings,action)=>{const a=run(label,settings,action);rows.push(a);return a;};
for(const action of ['sleep','rest','shelter']){
 const a=add('hungry',hunger,action);assert.equal(a.after.action,'idle');assert.equal(a.actualSleep+a.actualRest,0);
 assert.equal(a.after.sleep.sleepDebt>=a.before.sleep.sleepDebt,true);
 assert.equal(a.after.food,a.before.food);assert.equal(a.events.length,0);
}
const eat=add('hungry',hunger,'eat');
assert(eat.after.food<eat.before.food&&eat.after.needs.hunger<eat.before.needs.hunger&&eat.samePosition&&eat.cover);
assert.equal(eat.events.length,1);assert(eat.after.energy.reserve>eat.before.energy.reserve);
for(const action of ['sleep','rest','shelter']){
 const a=add('thirsty',thirsty,action);assert.equal(a.after.action,'idle');assert.equal(a.actualSleep+a.actualRest,0);
 assert.equal(a.after.water.water,a.before.water.water);
}
const drink=add('thirsty',thirsty,'drink');
assert(drink.fresh===1&&drink.after.needs.thirst<drink.before.needs.thirst&&drink.after.water.water>drink.before.water.water);
const sleep=add('calm',calm,'sleep'),rest=add('calm',calm,'rest');
assert.equal(sleep.actualSleep,1);assert(sleep.after.sleep.sleepDebt<sleep.before.sleep.sleepDebt);
assert.equal(rest.actualRest,1);assert(rest.after.sleep.sleepDebt>rest.before.sleep.sleepDebt);
assert(rest.after.sleep.effortFatigue<rest.before.sleep.effortFatigue);
const empty=add('empty', {...hunger,food:false},'eat');
assert.equal(empty.events.length,0);assert.equal(empty.after.energy.reserve,empty.before.energy.reserve);
const result={count:rows.length,rows};
writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({controlledAlternatives:rows.map(a=>({label:a.label,action:a.action,offer:a.offer,stopped:a.stopped,
  actualSleep:a.actualSleep,actualRest:a.actualRest,actualShelter:a.actualShelter,fresh:a.fresh,foodDebited:a.before.food-a.after.food,
  energyDelta:a.after.energy.reserve-a.before.energy.reserve,waterDelta:a.after.water.water-a.before.water.water,
  debtDelta:a.after.sleep.sleepDebt-a.before.sleep.sleepDebt,cover:a.cover,projectedCore:a.projection?.projectedThermal.coreDebt??null}))}));
