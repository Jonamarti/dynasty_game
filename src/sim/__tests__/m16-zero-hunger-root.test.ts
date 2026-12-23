import {test,expect} from 'vitest';
import {WorldState} from '../world/WorldState.ts';
import {frontierGeography} from '../../../tools/frontierFixture.ts';
import {isNursling} from '../entities/LifeStage.ts';
import {serializeSave,deserializeSave} from '../persistence/SaveFile.ts';
import {toWorldStateRecord} from '../persistence/WorldStateRecords.ts';

test('zero hunger remains finite across the authoritative root journey and parked arrival',()=>{
 const state=new WorldState({seed:'parked-world',world:{width:48,height:48,berryBushes:40,flintOutcrops:10,deadwood:20,gameHerds:0,predators:0},
  population:{bands:1,peoplePerBand:6,conceptionChance:0}, time:{ticksPerDay:40,daysPerSeason:20,startDay:0},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,coldRate:0,spoilRate:0}},
  {geography:frontierGeography(),start:{x:40.5,y:20.5},peoples:false});
 const infant=state.current.livingPeople().find(p=>isNursling(p,state.current.config.childhood));
 expect(infant).toBeDefined();if(!infant)throw Error('real infant absent');
 const mother=state.current.peopleById.get(infant.motherId!)!;
 expect(mother?.alive).toBe(true);
 const ids=[mother.id,infant.id];
 for(const p of state.current.people){p.needs.hunger=0;p.needs.thirst=0;}
 const origin=state.frontier.active!;
 const destination={cx:origin.cx-1,cy:origin.cy};
 expect(state.startJourney(destination,{actor:mother,travellerIds:ids,requireKnowledge:false})).toBeNull();
 const arrival=state.frontier.pendingJourney!.arrivalTick;
 expect(arrival).toBeGreaterThan(state.current.time.tick+3);
 const step=(w:WorldState)=>{w.current.step();w.advancePeoples();};
 const check=(w:WorldState)=>{
  const p=w.worldPeople();
  for(const id of ids){expect(p.get(id)?.alive).toBe(true);expect(p.get(id)?.needs.hunger).toBe(0);}
  expect([...p.values()].every(p=>Number.isFinite(p.needs.hunger))).toBe(true);
 };
 for(let i=0;i<3;i++){step(state);check(state);}
 const loaded=deserializeSave(serializeSave(state,10));
 expect(loaded.frontier.pendingJourney).toEqual(state.frontier.pendingJourney);
 while(state.current.time.tick<arrival){step(state);step(loaded);check(state);check(loaded);}
 expect(state.frontier.pendingJourney).toBeNull();expect(loaded.frontier.pendingJourney).toBeNull();
 expect(state.current.peopleById.has(mother.id)).toBe(false);expect(state.current.peopleById.has(infant.id)).toBe(false);
 expect(toWorldStateRecord(loaded)).toEqual(toWorldStateRecord(state));
},20000);
