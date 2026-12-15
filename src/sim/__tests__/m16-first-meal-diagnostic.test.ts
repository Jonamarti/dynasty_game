/** Branch-only first meal diagnostic: 15 paired real-engine arms; no gameplay or gate changes. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {Animal} from '../entities/Animal.ts';
import {RNG} from '../core/RNG.ts';
import {techPower} from '../knowledge/Tech.ts';
import {Brain, type BrainContext, lastScores, lastDrives} from '../ai/Brain.ts';
import {ActionSystem, type ActionContext} from '../systems/ActionSystem.ts';
import {createHash} from 'node:crypto';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {stableJson} from '../../../tools/checkpoint-fingerprint.ts';
import {telemetry} from '../core/Telemetry.ts';
import type {Person} from '../entities/Person.ts';
import type {Building} from '../entities/Building.ts';

const SEEDS = ['m16-tame-t1', 'm16-tame-first-1', 'm16-tame-first-2'] as const;
const VARIANTS = ['first-near', 'first-approach', 'already-fed', 'no-technique', 'no-food'] as const;
type Variant = typeof VARIANTS[number];

function trial(seed: string, variant: Variant, observed: boolean) {
  assert(!telemetry.isEnabled());
  const sim = new Simulation({
    seed,
    world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
      wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
      fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
    population: {bands: 1, peoplePerBand: 2, conceptionChance: 0, startingTech: []},
    needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
      coldRate: 0, companyRate: 0, spoilRate: 0},
    motivation: {nightSleep: false},
  });
  const members = sim.livingPeople();
  assert.equal(members.length, 2);
  const [person, bystander] = members as [Person, Person];
  // No founding camp in the scene: a laden person would otherwise unload
  // berries into its store over a long fixture, hiding the feeding debit.
  const internal = sim as unknown as {
    removeAnimal(a: Simulation['animals'][number], counter: string): void;
    removeBuilding(b: Building): void;
    removeTree(t: Simulation['trees'][number]): void;
    removePile(p: Simulation['piles'][number]): void;
    rebuildHashes(): void;
  };
  for (const a of [...sim.animals]) internal.removeAnimal(a, 'lab_fixture_removed_transport_animal');
  for (const b of [...sim.buildings]) internal.removeBuilding(b);
  for (const t of [...sim.trees]) internal.removeTree(t);
  for (const p of [...sim.piles]) internal.removePile(p);
  sim.nodes = [];
  sim.nodesById.clear();
  internal.rebuildHashes();

  for (const p of members) {
    p.age = 25 * p.daysPerYear;
    p.pregnant = false;
    p.forgetPlans();
    p.clearTarget();
    p.action = 'idle';
    p.actionTimer = 0;
    p.workedTicks = 0;
    p.job = null;
    for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
    p.equipment = {};
    p.carryContainerCapacity = 0;
    p.armsTaken = 0;
    p.health = 100;
    p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = p.needs.company = 0;
    p.mood.security = 100;
    p.knownTech.clear();
    assert(p.alive && !p.isChild && !p.isPlayer && p.order === null);
  }
  // Prepare positions once; no teleportation, alarm suppression, forced
  // action or fedBy injection in the never-fed arms.
  const px = Math.floor(person.x), py = Math.floor(person.y);
  assert(sim.world.isWalkable(px, py) && !sim.world.isWater(px, py));
  person.x = px; person.y = py;
  const tiles: {x:number;y:number;distance:number}[] = [];
  for (let y=1;y<sim.world.height-1;y++) for (let x=1;x<sim.world.width-1;x++) {
    if (!sim.world.isWalkable(x,y)||sim.world.isWater(x,y)||!sim.world.sameRegion(px,py,x,y)) continue;
    tiles.push({x,y,distance:Math.hypot(x-px,y-py)});
  }
  tiles.sort((a,b)=>a.distance-b.distance||a.y-b.y||a.x-b.x);
  const approach = variant === 'first-approach';
  const spot = tiles.find(t=>approach ? t.distance>=3&&t.distance<=4 : t.distance===1);
  assert(spot,'a real connected dry tile at the specified distance');
  const far=tiles.find(t=>t.distance>12)??tiles.at(-1)!;
  bystander.x=far.x; bystander.y=far.y;
  const animal = new Animal('deer',spot.x,spot.y,sim.ids.claimGroupId('herd',9876),new RNG(seed+'/animal'),sim.ids);
  animal.temperament = 0;
  if (variant === 'already-fed') {
    animal.fedBy.add(person.id);
    animal.meals = 1;
  }
  sim.animals.push(animal);
  sim.animalsById.set(animal.id,animal);
  sim.animalHash.insert(animal);
  if (variant !== 'no-technique') person.knownTech.add('taming');
  assert.equal(techPower(person,'taming')>0,variant!=='no-technique');
  person.skills.hunt=90;
  person.skills.track=90;
  if (variant !== 'no-food') person.inventory.add('berries',9);
  assert(!person.isLaden,'ordinary unladen case, distinct from #216');
  internal.rebuildHashes();
  assert(sim.sightOf(person)>=spot.distance);
  assert(sim.animalsById.get(animal.id)===animal);
  const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
  const snap=()=>({tick:sim.time.tick,meals:animal.meals,owner:animal.tamedBy,
    feeder:animal.fedBy.has(person.id),alive:animal.alive,personAlive:person.alive,
    food:person.inventory.count('berries'),distance:person.distanceTo(animal),
    alarm:animal.isAlarmed(sim.time.tick),stamina:animal.stamina});
  const initial=digest(),before=snap();
  const brain=(sim as unknown as {brain:Brain}).brain;
  const actions=(sim as unknown as {actionSystem:ActionSystem}).actionSystem;
  const think=brain.think.bind(brain),score=brain.score.bind(brain),execute=actions.execute.bind(actions);
  const prevScores=new Map(lastScores),prevDrives=new Map(lastDrives);
  const choices:Record<string,number>={};
  let offers=0,selected=0,approachTicks=0,alarmedApproachTicks=0;
  let minDistance=before.distance;
  const meals:{tick:number;debit:number;increment:number;action:Person['action'];order:Person['order'];target:number|null;distance:number}[]=[];
  if(observed) {
    brain.score=function(p,ctx,onResearch){
      const result=score(p,ctx,onResearch);
      if(p===person&&result.scores.some(r=>r.id==='tame'&&r.score>0))offers++;
      return result;
    };
    brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
      const choice=think(p,ctx,allowed);
      if(p===person){
        const id=choice??'none';
        choices[id]=(choices[id]??0)+1;
        if(choice==='tame'&&p.targetAnimalId===animal.id){
          selected++;
          assert.equal(p.order,null);
        }
      }
      return choice;
    };
    actions.execute=function(p:Person,ctx:ActionContext){
      if(p!==person){execute(p,ctx);return;}
      const old=animal.meals,food=p.inventory.count('berries'),action=p.action,order=p.order,
        target=p.targetAnimalId,distance=p.distanceTo(animal);
      if(action==='tame'&&target===animal.id){
        approachTicks++;
        if(animal.isAlarmed(ctx.tick))alarmedApproachTicks++;
        minDistance=Math.min(minDistance,distance);
      }
      execute(p,ctx);
      if(animal.meals!==old)meals.push({tick:ctx.tick,debit:food-p.inventory.count('berries'),
        increment:animal.meals-old,action,order,target,distance});
    };
  }
  telemetry.reset();telemetry.enable();
  try{
    for(let i=0;i<600&&animal.alive&&person.alive&&animal.meals===before.meals;i++)sim.step();
    return {initial,final:digest(),before,after:snap(),offers,selected,choices,approachTicks,
      alarmedApproachTicks,minDistance,meals,telemetry:telemetry.snapshot(),animalId:animal.id};
  }finally{
    brain.think=think;brain.score=score;actions.execute=execute;
    telemetry.disable();telemetry.reset();
    lastScores.clear();for(const [id,r] of prevScores)lastScores.set(id,r);
    lastDrives.clear();for(const [id,r] of prevDrives)lastDrives.set(id,r);
  }
}

describe('M16 #216 first-meal diagnostic (branch only, not a capability acceptance test)',()=>{
  for(const seed of SEEDS)for(const variant of VARIANTS)it(seed+' / '+variant,()=>{
    const clean=trial(seed,variant,false),seen=trial(seed,variant,true);
    expect(seen.initial).toBe(clean.initial);
    expect(seen.final).toBe(clean.final);
    expect(seen.after).toEqual(clean.after);
    expect(seen.telemetry).toEqual(clean.telemetry);
    expect(seen.before.meals).toBe(variant==='already-fed'?1:0);
    expect(seen.before.feeder).toBe(variant==='already-fed');
    expect(seen.before.owner).toBeNull();
    if(variant==='no-technique'||variant==='no-food'){
      expect(seen.selected).toBe(0);
      expect(seen.after.meals).toBe(seen.before.meals);
    }
    const delta=seen.after.meals-seen.before.meals;
    expect(seen.meals.reduce((n,x)=>n+x.increment,0)).toBe(delta);
    for(const meal of seen.meals){
      expect(meal.action).toBe('tame');
      expect(meal.order).toBeNull();
      expect(meal.target).toBe(seen.animalId);
      expect(meal.increment).toBe(1);
      expect(meal.debit).toBe(1);
      expect(meal.distance).toBeLessThanOrEqual(1.6);
      expect(seen.selected).toBeGreaterThan(0);
      expect(seen.after.feeder).toBe(true);
    }
    // A positive arm may legitimately fail; retain the outcome instead of
    // pretending the diagnostic establishes a successful first approach.
    console.log('M16_FIRST_MEAL '+JSON.stringify({seed,variant,before:seen.before,
      after:seen.after,offers:seen.offers,selected:seen.selected,choices:seen.choices,
      approachTicks:seen.approachTicks,alarmedApproachTicks:seen.alarmedApproachTicks,
      minDistance:seen.minDistance,meals:seen.meals,parity:true,
      animalFed:seen.telemetry.animal_fed??0}));
  },30000);
});
