/** #234 V2: unchanged original 14-scene preparation. All arms enforce
 * the same V1 body gate; only the experimental arbitration pool varies.
 * All actors, real clock, needs, scoring and execution remain active. */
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

const [mode,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(['baseline-observed','dominant-observed','union-clean','union-observed','joint-clean','joint-observed'].includes(mode));assert(output);
const observing=mode.endsWith('-observed');
const arbitration=mode.startsWith('union-')?'eligible_union':mode.startsWith('joint-')?'joint':'dominant';
const traceApi=observing?await import('../src/sim/ai/DecisionTrace.ts'):null;
const physicalApi=observing?await import('../src/sim/core/PhysicalTrace.ts'):null;
const scenes=[
 {label:'calm-doorway',start:'doorway',hunger:0,thirst:0,food:false,well:false,fatigue:30},
 {label:'calm-outside',start:'outside',hunger:0,thirst:0,food:false,well:false,fatigue:30},
 {label:'hungry-inside',start:'inside',hunger:60,thirst:0,food:true,well:false,fatigue:99},
 {label:'thirsty-inside',start:'inside',hunger:0,thirst:60,food:false,well:true,fatigue:99},
 {label:'hungry-doorway',start:'doorway',hunger:60,thirst:0,food:true,well:false,fatigue:99},
 {label:'thirsty-doorway',start:'doorway',hunger:0,thirst:60,food:false,well:true,fatigue:99},
 {label:'no-staged-intake',start:'inside',hunger:60,thirst:0,food:false,well:false,fatigue:99},
 {label:'calm-tired-inside',start:'inside',hunger:0,thirst:0,food:false,well:false,fatigue:99},
 {label:'hungry-inside-low-cold',start:'inside',hunger:60,thirst:0,food:true,well:false,fatigue:99,cold:10},
 {label:'thirsty-inside-low-cold',start:'inside',hunger:0,thirst:60,food:false,well:true,fatigue:99,cold:10},
 {label:'both-inside',start:'inside',hunger:60,thirst:60,food:true,well:true,fatigue:99},
 {label:'both-inside-low-cold',start:'inside',hunger:60,thirst:60,food:true,well:true,fatigue:99,cold:10},
 {label:'both-inside-low-fatigue',start:'inside',hunger:60,thirst:60,food:true,well:true,fatigue:10},
 {label:'both-doorway',start:'doorway',hunger:60,thirst:60,food:true,well:true,fatigue:99},
];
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
 p.needs.hunger=s.hunger;p.needs.thirst=s.thirst;p.needs.cold=s.cold??98;p.needs.fatigue=s.fatigue;p.needs.company=0;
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

const state=p=>({id:p.id,alive:p.alive,x:p.x,y:p.y,action:p.action,order:p.order,
 needs:{...p.needs},health:p.health,inventory:p.inventory.entries(),
 target:{x:p.targetX,y:p.targetY,building:p.targetBuildingId,item:p.targetItemId,node:p.targetNodeId},
 timer:p.actionTimer});
function run(spec){
 const {sim,p,site,well,door}=prepare(spec);
 sim.brain.setExperimentalEntryPolicy('body_gate');
 if(arbitration!=='dominant') sim.brain.setExperimentalArbitrationPolicy(arbitration);
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const prepared={actor:p.id,house:site.id,door,well:well?{id:well.id,x:well.centerX,y:well.centerY}:null,
  state:state(p),temperature:sim.time.temperature,tick:sim.time.tick};
 const samples=[{tick:sim.time.tick,hash:digest()}],frames=[];
 let decisions=null,effects=null;
 telemetry.reset();telemetry.enable();
 try{
  if(observing){decisions=traceApi.attachDecisionTrace(p);effects=physicalApi.attachPhysicalTrace(p);}
  for(let i=0;i<80;i++){
   const before=observing?state(p):null;
   sim.step();
   samples.push({tick:sim.time.tick,hash:digest()});
   if(observing){
    const d=decisions.recorder.drain(),e=effects.recorder.drain(),g=effects.recorder.drainGates();
    assert.equal(g.droppedGates,0,'gate overflow; report incomplete');
    assert(g.gateChecks.every(x=>x.actorId===p.id||x.subjectId===p.id));
    assert.equal(d.droppedDecisions,0,'decision overflow; report incomplete');
    assert.equal(e.droppedEffects,0,'effect overflow; report incomplete');
    assert(d.decisions.every(x=>x.actorId===p.id&&x.tick===sim.time.tick));
    assert(e.effects.every(x=>x.actorId===p.id||x.subjectId===p.id));
    frames.push({tick:sim.time.tick,before,after:state(p),...d,...e,...g});
   }
  }
  if(observing){
   assert(frames.some(f=>f.decisions.some(d=>d.allowed===null&&d.atChoice.order===null)),
    'missing unrestricted autonomous decision: fixture not exercised');
   assert(frames.some(f=>f.effects.some(e=>e.kind==='thermal_update')),'missing thermal witness');
  }
  return {spec,prepared,samples,final:state(p),telemetry:telemetry.snapshot(),max:telemetry.maxSnapshot(),frames};
 }finally{effects?.detach();decisions?.detach();telemetry.disable();telemetry.reset();}
}
const rows=[];
for(const spec of scenes){
 const row=run(spec);rows.push(row);
 writeFileSync(output,JSON.stringify({mode,rows})+'\n');
 console.log(JSON.stringify({mode,scene:spec.label,ticks:row.samples.length-1,alive:row.final.alive,
  decisions:row.frames.reduce((n,f)=>n+f.decisions.length,0),effects:row.frames.reduce((n,f)=>n+f.effects.length,0)}));
}
