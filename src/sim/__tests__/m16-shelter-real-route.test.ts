/** Permanent regression from the exact real-route A/B diagnostic
 * 49660296767. Explicit shelter order, winter and a prepared completed hut.
 * No mocked movement, needs, reachBuilding or terrain. Hunger/thirst drains
 * disabled in this fixture only; this does not assert autonomous selection. */
import assert from 'node:assert/strict';
import {describe,expect,it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {BUILDINGS,type Building} from '../entities/Building.ts';
import {houseDoor,applyHouseWalls,houseInteriorContains} from '../world/HouseInterior.ts';
import {telemetry} from '../core/Telemetry.ts';

function run(start:'doorway'|'outside'){
 const sim=new Simulation({seed:'house-lifecycle',
  world:{width:64,height:64,berryBushes:40,flintOutcrops:10,deadwood:20,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0},
  population:{bands:1,peoplePerBand:4},
  time:{startDay:35},needs:{hungerRate:0,thirstRate:0}});
 const owner=sim.livingPeople().find(p=>!p.isChild)!;
 assert(owner);const band=sim.bands.find(b=>b.id===owner.bandId)!;
 let site:Building|null=null;
 const def=BUILDINGS.mud_hut!;
 for(let y=4;y<sim.world.height-def.height-4&&!site;y++)for(let x=4;x<sim.world.width-def.width-4&&!site;x++){
  if(!sim.canPlace(def,x,y)||!sim.world.sameRegion(owner.x,owner.y,x,y))continue;
  const exits=[[x+Math.floor(def.width/2),y-1],[x+def.width,y+Math.floor(def.height/2)],[x+Math.floor(def.width/2),y+def.height],[x-1,y+Math.floor(def.height/2)]];
  if(!exits.every(([ex,ey])=>sim.world.isWalkable(ex!,ey!)))continue;
  site=sim.place('mud_hut',x,y,owner.bandId);
 }
 assert(site,'prepared mud hut with dry walkable approaches');
 for(const [id,n] of Object.entries(site.def.materials))site.delivered.add(id,n);
 assert(site.addWork(site.def.workTicks));
 applyHouseWalls(sim.world,site,band,sim.peopleHash,true);
 assert(site.complete&&!site.ruined&&site.wallsApplied);
 const door=houseDoor(site,band);
 assert(sim.world.isWalkable(door.x,door.y));
 assert(sim.world.isHouseWallBlocked(site.x,site.y));
 // Use a point unambiguously inside the doorway tile and also inside the
 // old footprint predicate. The real room floor excludes that tile.
 let x=door.x+.25,y=door.y+.25;
 if(start==='outside'){
  if(door.side==='north')y-=1;
  else if(door.side==='south')y+=1;
  else if(door.side==='east')x+=1;
  else x-=1;
 }
 sim.peopleHash.remove(owner);owner.x=x;owner.y=y;sim.peopleHash.insert(owner);
 assert(sim.world.isWalkable(Math.floor(x),Math.floor(y)));
 assert(!houseInteriorContains(site,x,y));
 if(start==='doorway')assert(site.contains(x,y));
 owner.needs.hunger=owner.needs.thirst=0;owner.needs.cold=60;owner.needs.fatigue=30;
 owner.health=100;
 for(const slot of Object.keys(owner.equipment) as (keyof typeof owner.equipment)[])owner.equipment[slot]=null;
 assert(sim.time.temperature<-.75);
 const initial={tick:sim.time.tick,x,y,cold:owner.needs.cold,temperature:sim.time.temperature,door,roof:site.id};
 telemetry.reset();telemetry.enable();
 try{
  assert(sim.order(owner,'shelter',{buildingId:site.id}),sim.lastRefusal??'shelter order rejected');
  const trace:{tick:number;x:number;y:number;action:string;inside:boolean;cold:number;temperature:number;sheltering:number}[]=[];
  for(let i=0;i<80;i++){
   sim.step();
   trace.push({tick:sim.time.tick,x:owner.x,y:owner.y,action:owner.action,
    inside:houseInteriorContains(site,owner.x,owner.y),cold:owner.needs.cold,
    temperature:sim.time.temperature,sheltering:telemetry.get('sheltering')});
  }
  const firstInside=trace.findIndex(r=>r.inside),last=trace.at(-1)!;
  const afterEntry=firstInside>=0?trace.slice(firstInside):[];
  return {start,initial,firstInside,insideTicks:trace.filter(r=>r.inside).length,
    coldDelta:last.cold-initial.cold,insideColdDelta:afterEntry.length?last.cold-afterEntry[0]!.cold:null,
    final:last,alive:owner.alive,trace};
 }finally{telemetry.disable();telemetry.reset();}
}

describe('M16 shelter: real physical route and winter relief',()=>{
 it.each(['doorway','outside'] as const)('enters and warms from %s',start=>{
  const result=run(start);
  expect(result.alive).toBe(true);
  expect(result.firstInside).toBeGreaterThanOrEqual(0);
  expect(result.insideTicks).toBeGreaterThanOrEqual(30);
  expect(result.insideColdDelta).not.toBeNull();
  expect(result.insideColdDelta!).toBeLessThan(0);
  expect(result.coldDelta).toBeLessThan(0);
  expect(result.final.inside).toBe(true);
 });
});
