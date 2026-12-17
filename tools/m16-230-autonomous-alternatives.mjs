/** #230 T2b.3 — full-world clock, exact independent candidate arms.
 * Prepared resources and needs only; no order, forced action or allowed pool.
 * All other actors and systems remain active. Not a demographic cohort. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {BUILDINGS} from '../src/sim/entities/Building.ts';
import {houseDoor,houseInteriorTiles,houseInteriorContains,applyHouseWalls} from '../src/sim/world/HouseInterior.ts';
import {hasRoomFor} from '../src/sim/ai/Occupancy.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {createShadow,needs,meal,poisonLoss,executed,validateShadow} from './m16-229-shadow-ledger.mjs';
import {initThermal,observeThermal,validateThermal} from './m16-230-thermal-shadow-ledger.mjs';

const [mode,arm,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(['clean','observed'].includes(mode));assert(output);
const scenarios=[
 {label:'calm-doorway',start:'doorway',hunger:0,thirst:0,food:false,well:false,fatigue:30},
 {label:'calm-outside',start:'outside',hunger:0,thirst:0,food:false,well:false,fatigue:30},
 {label:'hungry-inside',start:'inside',hunger:60,thirst:0,food:true,well:false,fatigue:99},
 {label:'thirsty-inside',start:'inside',hunger:0,thirst:60,food:false,well:true,fatigue:99},
 {label:'hungry-doorway',start:'doorway',hunger:60,thirst:0,food:true,well:false,fatigue:99},
 {label:'thirsty-doorway',start:'doorway',hunger:0,thirst:60,food:false,well:true,fatigue:99},
 {label:'no-staged-intake',start:'inside',hunger:60,thirst:0,food:false,well:false,fatigue:99},
 {label:'calm-tired-inside',start:'inside',hunger:0,thirst:0,food:false,well:false,fatigue:99},
];
const keys=['sleeping','sleeping_open','sleeping_furniture','rest','sheltering','drink_fresh','drink_sea'];
function complete(site){
 for(const [id,n] of Object.entries(site.def.materials))site.delivered.add(id,n);
 assert(site.addWork(site.def.workTicks));assert(site.complete&&!site.ruined);
}
function prepare(s){
 // Same real-geometry setup as #49's reviewed route fixture. Retain normal
 // needs rates: exact thresholds below are initial values, not frozen scores.
 const sim=new Simulation({seed:'house-lifecycle',
  world:{width:64,height:64,berryBushes:40,flintOutcrops:10,deadwood:20,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0},
  population:{bands:1,peoplePerBand:4},time:{startDay:35}});
 const p=sim.livingPeople().find(x=>!x.isChild);assert(p&&!p.isPlayer);
 const band=sim.bands.find(b=>b.id===p.bandId);assert(band);
 sim.headlessFocusBand=p.bandId;
 const def=BUILDINGS.mud_hut;
 let site=null;
 for(let y=4;y<sim.world.height-def.height-4&&!site;y++)for(let x=4;x<sim.world.width-def.width-4&&!site;x++){
  if(!sim.canPlace(def,x,y)||!sim.world.sameRegion(p.x,p.y,x,y))continue;
  const exits=[[x+Math.floor(def.width/2),y-1],[x+def.width,y+Math.floor(def.height/2)],[x+Math.floor(def.width/2),y+def.height],[x-1,y+Math.floor(def.height/2)]];
  if(!exits.every(([ex,ey])=>sim.world.isWalkable(ex,ey)))continue;
  site=sim.place('mud_hut',x,y,p.bandId);
 }
 assert(site,'prepared dry accessible house');complete(site);
 applyHouseWalls(sim.world,site,band,sim.peopleHash,true);
 assert(site.wallsApplied);
 const door=houseDoor(site,band);
 let x=door.x+.25,y=door.y+.25;
 if(s.start==='outside'){
  if(door.side==='north')y--;else if(door.side==='south')y++;
  else if(door.side==='east')x++;else x--;
 }else if(s.start==='inside'){
  const tile=houseInteriorTiles(site).find(q=>sim.world.isWalkable(q.x,q.y));assert(tile);
  x=tile.x+.25;y=tile.y+.25;
 }
 assert(sim.world.isWalkable(Math.floor(x),Math.floor(y)));
 assert.equal(houseInteriorContains(site,x,y),s.start==='inside');
 sim.peopleHash.remove(p);p.x=x;p.y=y;sim.peopleHash.insert(p);
 assert(hasRoomFor(site,p,sim.peopleHash),'initial admission required');
 p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.order=null;
 p.health=100;p.equipment={};
 for(const [id,n] of p.inventory.entries())p.inventory.remove(id,n);
 p.knownTech.add('plant_lore');
 if(s.food)p.inventory.add('berries',2);
 p.needs.hunger=s.hunger;p.needs.thirst=s.thirst;p.needs.cold=98;p.needs.fatigue=s.fatigue;p.needs.company=0;
 p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,48);
 // Explicit QA preparation: a completed nearby physical well, not an
 // omniscient Brain target. Ordinary score/knowledge/permission still apply.
 let well=null;
 if(s.well){
  sim.knownTech.add('well');p.knownTech.add('well');
  const wdef=BUILDINGS.well,spots=[];
  for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){
   const wx=Math.floor(x)+dx,wy=Math.floor(y)+dy;
   if(sim.canPlace(wdef,wx,wy)&&sim.world.sameRegion(x,y,wx,wy))
    spots.push({x:wx,y:wy,d:Math.hypot(wx+wdef.width/2-x,wy+wdef.height/2-y)});
  }
  spots.sort((a,b)=>a.d-b.d||a.y-b.y||a.x-b.x);
  for(const q of spots){well=sim.place('well',q.x,q.y,p.bandId);if(well)break;}
  assert(well,'nearby physical well required');complete(well);
 }
 return {sim,p,site,well,door};
}
const target=p=>({building:p.targetBuildingId,x:p.targetX,y:p.targetY,item:p.targetItemId,node:p.targetNodeId});
const current=p=>({x:p.x,y:p.y,action:p.action,order:p.order,needs:{...p.needs},health:p.health,food:p.inventory.count('berries'),...{target:target(p)}});
function run(spec){
 const {sim,p,site,well,door}=prepare(spec);
 const hash=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const initial=hash(),prepared={actor:p.id,site:site.id,door,well:well?{id:well.id,x:well.centerX,y:well.centerY}:null,
  state:current(p),temperature:sim.time.temperature,tick:sim.time.tick};
 const actions=sim.actionSystem,brain=sim.brain,oldThink=brain.think,oldScore=brain.score,
  oldExecute=actions.execute,oldStop=actions.stop,oldAbandon=actions.abandon,oldCount=telemetry.count;
 const trace=[],decisions=[],samples=[],mealEvents=[],needEvents=[];
 const shadow=createShadow({hunger:p.needs.hunger,thirst:p.needs.thirst,ticksPerDay:sim.config.time.ticksPerDay,hungerRate:sim.config.needs.hungerRate});
 initThermal(shadow,p.needs.cold);
 let pending=null,scoring=false,raw=null,active=null;
 const phys=(who,ctx)=>({inside:houseInteriorContains(site,who.x,who.y),admitted:hasRoomFor(site,who,ctx.peopleHash),complete:site.complete,ruined:site.ruined});
 if(mode==='observed'){
  brain.score=function(who,ctx,...args){
   const r=oldScore.call(this,who,ctx,...args);
   if(who===p&&scoring)raw={scores:r.scores.map(x=>({id:x.id,score:x.score})),
    water:r.found.water?{x:r.found.water.x,y:r.found.water.y}:null,
    food:r.found.foodToEat,shelter:r.found.shelter?.id??null};
   return r;
  };
  brain.think=function(who,ctx,allowed){
   if(who!==p)return oldThink.call(this,who,ctx,allowed);
   const before=current(who);scoring=true;raw=null;
   let chosen;
   try{chosen=oldThink.call(this,who,ctx,allowed);}finally{scoring=false;}
   decisions.push({tick:ctx.time.tick,chosen,filtered:allowed!==undefined,before,after:current(who),raw});
   return chosen;
  };
  actions.stop=function(who,reason,...args){
   if(who===p&&active)active.stops.push({kind:'stop',reason});
   return oldStop.call(this,who,reason,...args);
  };
  actions.abandon=function(who,reason,...args){
   if(who===p&&active)active.stops.push({kind:'abandon',reason});
   return oldAbandon.call(this,who,reason,...args);
  };
  telemetry.count=function(key,n=1){
   if(!key.startsWith('lab229:'))return oldCount.call(this,key,n);
   const e=JSON.parse(key.slice(7));
   if(e.actor!==p.id)return;
   assert.equal(e.tick,sim.time.tick);
   if(e.kind==='meal'){meal(shadow,e);mealEvents.push(e);}
   else if(e.kind==='needs'){assert.equal(pending,null);needs(shadow,e);pending=e.tick;needEvents.push(e);}
   else if(e.kind==='thermal'){assert.equal(pending,e.tick);observeThermal(shadow,e);}
   else if(e.kind==='poisonLoss')poisonLoss(shadow,e);
   else throw Error('unknown event '+e.kind);
  };
  actions.execute=function(who,ctx){
   if(who!==p)return oldExecute.call(this,who,ctx);
   const before=keys.map(k=>telemetry.get(k)),quality=telemetry.get('homes_sleep_recovery_effective_quality_sum');
   const row={tick:ctx.tick,before:current(who),beforePhysical:phys(who,ctx),stops:[]};
   active=row;
   try{oldExecute.call(this,who,ctx);}finally{active=null;}
   row.events=Object.fromEntries(keys.map((k,i)=>[k,telemetry.get(k)-before[i]]));
   row.after=current(who);row.afterPhysical=phys(who,ctx);
   const sleep=row.events.sleeping+row.events.sleeping_open+row.events.sleeping_furniture;
   assert(sleep<=1&&row.events.rest<=1&&!(sleep&&row.events.rest));
   assert.equal(pending,ctx.tick,'real execution needs event coverage');pending=null;
   executed(shadow,{phase:sleep?'sleep':row.events.rest?'rest':'awake',fresh:row.events.drink_fresh>0,
    salt:row.events.drink_sea>0,quality:telemetry.get('homes_sleep_recovery_effective_quality_sum')-quality});
   row.shadow={energy:shadow.energy.reserve,energyDebt:shadow.energy.debt,water:shadow.water.water,
    sleepDebt:shadow.sleep.sleepDebt,coreDebt:shadow.thermal.coreDebt,discomfort:shadow.thermal.discomfort};
   trace.push(row);
  };
 }
 telemetry.reset();telemetry.enable();
 try{
  samples.push({tick:sim.time.tick,hash:initial});
  for(let i=0;i<80;i++){
   sim.step();
   if(mode==='observed'&&pending!==null){shadow.totals.unknownPhaseTicks++;pending=null;}
   samples.push({tick:sim.time.tick,hash:hash()});
  }
  const result={label:spec.label,mode,arm,prepared,initial,final:hash(),samples,
   report:telemetry.snapshot(),max:telemetry.maxSnapshot(),alive:p.alive,finalState:current(p),
   decisions,trace,mealEvents,needEvents,shadow:mode==='observed'?shadow:null};
  if(mode==='observed'){
   validateShadow(shadow);validateThermal(shadow);
   assert(decisions.length>0&&trace.length>0,'missing autonomous exercise');
   assert(decisions.every(d=>!d.filtered&&d.before.order===null),'not an unrestricted autonomous decision');
  }
  return result;
 }finally{brain.think=oldThink;brain.score=oldScore;actions.execute=oldExecute;actions.stop=oldStop;
  actions.abandon=oldAbandon;telemetry.count=oldCount;telemetry.disable();telemetry.reset();}
}
const rows=[];
for(const s of scenarios){rows.push(run(s));writeFileSync(output,JSON.stringify({mode,arm,rows})+'\n');}
console.log(JSON.stringify({mode,arm,cases:rows.map(r=>({label:r.label,alive:r.alive,choices:r.decisions.length,executions:r.trace.length}))}));
