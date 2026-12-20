import { expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { RNG } from '../core/RNG.ts';
import { BUILDINGS, type Building } from '../entities/Building.ts';
import { planBuildings } from '../systems/BandConstructionPlanner.ts';

it('the first quick roof cannot be considered while two unfinished huts occupy the cap',()=>{
 const sim=new Simulation({seed:'generations'});
 const band=sim.bands.find(b=>sim.livingPeople().filter(p=>p.bandId===b.id).length>8)!;
 const members=sim.livingPeople().filter(p=>p.bandId===band.id);
 const huts=sim.buildings.filter(b=>b.ownerBandId===band.id&&b.def.id==='mud_hut');
 expect(huts).toHaveLength(2);
 expect(huts.every(b=>!b.complete&&!b.materialsReady)).toBe(true);
 const proposals=(buildings:Building[])=>{
  const wanted:string[]=[];
  const ctx={
   buildings,rng:new RNG('only-planner-shared-control'),place:(id:string)=>{wanted.push(id);return null;},
   personById:(id:number)=>sim.peopleById.get(id),
   day:sim.time.day,tick:sim.time.tick,world:sim.world,buildingHash:sim.buildingHash,freshShoreHash:sim['freshShoreHash'],
   abandonSite:()=>{throw new Error('test must not abandon anything');},
  };
  planBuildings(band,members,ctx,sim.bandSystem.chiefByBand,new Map());
  return wanted;
 };
 expect(proposals([...huts])).toEqual([]);
 const free=proposals(huts.slice(0,1));
 expect(free.length).toBeGreaterThan(0);
 expect(free.every(id=>id==='lean_to')).toBe(true);
 expect(BUILDINGS.lean_to!.workTicks).toBeLessThan(BUILDINGS.mud_hut!.workTicks);
 expect(huts.every(b=>!b.complete)).toBe(true);
});

it('a real stale-site cleanup only frees shelter planning once it is below the cap',()=>{
 for(const staleCount of [0,1,2]){
  const sim=new Simulation({seed:'generations'});
  const band=sim.bands.find(b=>sim.livingPeople().filter(p=>p.bandId===b.id).length>8)!;
  const members=sim.livingPeople().filter(p=>p.bandId===band.id);
  const projects=sim.buildings.filter(b=>b.ownerBandId===band.id&&!b.complete);
  expect(projects.map(b=>b.def.id)).toEqual(['mud_hut','mud_hut','storage_pit']);
  sim.time.tick=6*sim.config.time.ticksPerDay;
  const protectedHut=projects[0]!, stale=projects.slice(1,1+staleCount);
  protectedHut.delivered.add('sticks',1);
  const mark=(b:Building)=>b.progress+b.delivered.total+(b.earth?.reduce((n,t)=>n+t.progress,0)??0);
  const marks=new Map(projects.map(b=>[b.id,{mark:mark(b),day:sim.time.day-(stale.includes(b)?6:0)}]));
  const wanted:string[]=[];
  const ctx={
   buildings:sim.buildings,rng:new RNG('actual-cleanup-control'),place:(id:string,x:number,y:number,bandId:number,sponsorId?:number|null)=>{
    wanted.push(id);return sim.place(id,x,y,bandId,sponsorId);
   },
   personById:(id:number)=>sim.peopleById.get(id),
   day:sim.time.day,tick:sim.time.tick,world:sim.world,buildingHash:sim.buildingHash,freshShoreHash:sim['freshShoreHash'],
   abandonSite:(b:Building)=>sim['abandonSite'](b),
  };
  planBuildings(band,members,ctx,sim.bandSystem.chiefByBand,marks);
  expect(sim.buildingsById.get(protectedHut.id)).toBe(protectedHut);
  expect(protectedHut.delivered.count('sticks')).toBe(1);
  for(const b of stale)expect(sim.buildingsById.has(b.id)).toBe(false);
  if(staleCount<2)expect(wanted).toEqual([]);
  else{
   expect(wanted.length).toBeGreaterThan(0);
   expect(wanted.every(id=>id==='lean_to')).toBe(true);
   const added=sim.buildings.filter(b=>b.ownerBandId===band.id&&b.def.id==='lean_to');
   expect(added).toHaveLength(1);
   expect(added[0]!.complete).toBe(false);
   expect(added[0]!.sponsorId).not.toBeNull();
  }
 }
});
