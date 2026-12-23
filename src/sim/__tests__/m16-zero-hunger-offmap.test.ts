import {test,expect} from 'vitest';
import {WorldState} from '../world/WorldState.ts';
import {ComarcaOffmapRuntime} from '../world/ComarcaOffmapRuntime.ts';
import {frontierGeography} from '../../../tools/frontierFixture.ts';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {fromPersonRecord} from '../persistence/EntityRecords.ts';
import {isNursling} from '../entities/LifeStage.ts';
test('parked comarca advances real nurslings without basal hunger drift and resumes exactly',()=>{
 const root=new WorldState({seed:'parked-world',world:{width:48,height:48,berryBushes:40,flintOutcrops:10,deadwood:20,gameHerds:0,predators:0},
  population:{bands:1,peoplePerBand:6,conceptionChance:0},
  time:{ticksPerDay:40,daysPerSeason:20,startDay:0},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,coldRate:0,spoilRate:0}},
 {geography:frontierGeography(),start:{x:40.5,y:20.5},peoples:false});
 const sim=root.current, infant=sim.livingPeople().find(p=>isNursling(p,sim.config.childhood));
 expect(infant).toBeDefined();
 if(!infant)throw Error('real infant absent');
 expect(infant.motherId).not.toBeNull();
 const mother=sim.peopleById.get(infant.motherId!)!;
 expect(mother.alive).toBe(true);
 for(const p of sim.people){p.needs.hunger=0;p.needs.thirst=0}
 const start=ComarcaOffmapRuntime.start(toCheckpointRecord(sim),root.tileLedger.capture(root)).toRecord();
 const assertFinite=(r:typeof start)=>{
  const members=r.compact.map(p=>fromPersonRecord(p.person));
  expect(members.find(p=>p.id===infant.id)?.needs.hunger).toBe(0);
  expect(members.find(p=>p.id===mother.id)?.needs.hunger).toBe(0);
  expect(members.every(p=>Number.isFinite(p.needs.hunger))).toBe(true);
 };
 const a=ComarcaOffmapRuntime.fromRecord(start).advanceTo(41,root.geography);
 const part=ComarcaOffmapRuntime.fromRecord(start).advanceTo(17,root.geography);
 assertFinite(part);
 const restored=ComarcaOffmapRuntime.fromRecord(JSON.parse(JSON.stringify(part)));
 expect(restored.toRecord()).toEqual(part);
 const b=restored.advanceTo(41,root.geography);
 assertFinite(a);assertFinite(b);
 expect(a.checkpoint.lastAdvancedTick).toBe(41);
 expect(b.compact).toEqual(a.compact);
 expect(b.checkpoint.roster).toEqual(a.checkpoint.roster);
 expect(b.life).toEqual(a.life);
 expect(b.checkpoint.objects).toEqual(a.checkpoint.objects);
 expect(sim.time.tick).toBe(0);
});
