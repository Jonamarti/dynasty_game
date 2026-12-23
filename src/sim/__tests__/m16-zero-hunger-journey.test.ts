import { test } from 'vitest'
import assert from 'node:assert/strict'
import {Simulation} from '../core/Simulation.ts'
import {isNursling} from '../entities/LifeStage.ts'
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts'
test('zero drift stays finite in actual journey and same-build resume',()=>{
 const sim=new Simulation({seed:'m16-150-real-prototype',
  world:{width:48,height:48,berryBushes:40,flintOutcrops:10,deadwood:20,gameHerds:0,predators:0},
  population:{bands:1,peoplePerBand:6},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,coldRate:0,spoilRate:0}})
 const infant=sim.livingPeople().find(p=>isNursling(p,sim.config.childhood))
 assert.ok(infant)
 assert.notEqual(infant.motherId,null)
 const mother=infant.motherId===null ? undefined : sim.peopleById.get(infant.motherId)
 assert.ok(mother?.alive)
 const ids=[infant.id,mother.id]
 const stay=sim.livingPeople().find(p=>!ids.includes(p.id));assert.ok(stay)
 for(const p of sim.people){p.needs.hunger=0;p.needs.thirst=0}
 const startAge=stay.age
 const check=(s: Simulation)=>{
  const child=s.peopleById.get(infant.id)
  assert.ok(child?.alive);assert.equal(child.needs.hunger,0)
  const caregiver=s.peopleById.get(mother.id)
  const nonTraveller=s.peopleById.get(stay.id)
  assert.ok(caregiver?.alive)
  assert.ok(nonTraveller)
  assert.equal(caregiver.needs.hunger,0)
  assert.equal(nonTraveller.age,startAge)
  for(const p of s.livingPeople())assert.ok(Number.isFinite(p.needs.hunger),String(p.id))
 }
 sim.advanceJourneyTick(ids,sim.time.tick+1);check(sim)
 const saved=toCheckpointRecord(sim)
 const restored=Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(saved)))
 assert.deepEqual(toCheckpointRecord(restored),saved)
 for(let n=0;n<8;n++){
  sim.advanceJourneyTick(ids,sim.time.tick+1)
  restored.advanceJourneyTick(ids,restored.time.tick+1)
  check(sim);check(restored)
  assert.deepEqual(toCheckpointRecord(restored),toCheckpointRecord(sim))
 }
 assert.equal(sim.time.tick,9)
})
