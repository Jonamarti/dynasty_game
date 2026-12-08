import { describe, expect, it, vi } from 'vitest';
import { coupleRestPreference, coupleRoofBonus } from '../ai/CoupleRest.ts';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { TimeManager } from '../core/TimeManager.ts';
import { SpatialHash } from '../core/SpatialHash.ts';
import { RNG } from '../core/RNG.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { Person } from '../entities/Person.ts';
import { RelationshipGraph } from '../social/Relationships.ts';

function person(name: string) {
  const p = new Person(name, 10, 10, 1, new RNG(name), 80);
  p.age = 25 * p.daysPerYear;
  p.needs.hunger = p.needs.thirst = p.needs.cold = 0;
  p.traits.loyalty = 1;
  p.householdId = 1;
  p.order = null;
  return p;
}
function roof(x: number, y: number, band = 1) {
  const b = new Building(BUILDINGS.lean_to!, x, y, band);
  b.complete = true;
  return b;
}
function couple() {
  const a = person('A'), b = person('B');
  a.spouseId = b.id; b.spouseId = a.id;
  const home = roof(12, 12), other = roof(16, 12);
  b.x = other.centerX; b.y = other.centerY;
  b.action = 'sleep'; b.targetBuildingId = other.id;
  const people = new Map([[a.id, a], [b.id, b]]);
  const hash = new SpatialHash<Person>(); hash.rebuild([a, b]);
  const relationships = new RelationshipGraph();
  relationships.edge(a.id, b.id).romance = 100;
  const pref = (visible: Person[] = [b], calm = 1) =>
    coupleRestPreference(a, people, visible, relationships, home.id, calm);
  return { a, b, home, other, people, hash, relationships, pref };
}
describe('M16 #175 A1: shared rest destination preference', () => {
  it('favours a known home and the visible spouse already under a different roof', () => {
    const { home, other, hash, pref } = couple();
    expect(coupleRoofBonus(pref(), home, hash)).toBe(4);
    expect(coupleRoofBonus(pref(), other, hash)).toBe(8);
    expect(coupleRoofBonus(pref(), roof(20, 20), hash)).toBe(0);
  });
  it('does not track a remote spouse or infer arrival from a sleep target', () => {
    const { b, other, home, hash, pref } = couple();
    expect(coupleRoofBonus(pref([]), home, hash)).toBe(4);
    expect(coupleRoofBonus(pref([]), other, hash)).toBe(0);
    b.x = 2; b.y = 2; hash.rebuild([b]);
    expect(coupleRoofBonus(pref(), other, hash)).toBe(0);
  });
  it('can follow actual visible rest without a furniture target and needs no shared address', () => {
    const { b, other, home, hash, pref } = couple();
    b.householdId = 2; b.action = 'rest'; b.targetBuildingId = null;
    expect(coupleRoofBonus(pref(), home, hash)).toBe(0);
    expect(coupleRoofBonus(pref(), other, hash)).toBe(8);
  });
  it('scales with dusk, affection and personality; disappears by day', () => {
    const { a, b, other, hash, pref, relationships } = couple();
    a.traits.loyalty = 0;
    relationships.edge(a.id, b.id).romance = 50;
    expect(coupleRoofBonus(pref([b], 0.5), other, hash)).toBe(1);
    expect(pref([b], 0)).toBeNull();
    relationships.edge(a.id, b.id).deeds = -100;
    expect(pref()).toBeNull();
  });
  it('does not favour a feared, dead, non-reciprocal or juvenile partner', () => {
    const { a, b, pref, relationships } = couple();
    relationships.edge(a.id, b.id).dread = 100;
    expect(pref()).toBeNull();
    relationships.edge(a.id, b.id).dread = 0;
    b.spouseId = null; expect(pref()).toBeNull();
    b.spouseId = a.id; b.age = 0; expect(pref()).toBeNull();
    b.age = 25 * b.daysPerYear; b.alive = false; expect(pref()).toBeNull();
  });
  it('yields to thirst, hunger and explicit orders', () => {
    const { a, pref } = couple();
    a.needs.thirst = 46; expect(pref()).toBeNull();
    a.needs.thirst = 0; a.needs.hunger = 51; expect(pref()).toBeNull();
    a.needs.hunger = 0; a.order = 'sleep'; expect(pref()).toBeNull();
  });
  it('does not reward a ruined, unfinished or unadmitted spouse roof', () => {
    const { b, other, hash, pref } = couple();
    other.complete = false; expect(coupleRoofBonus(pref(), other, hash)).toBe(0);
    other.complete = true;
    const c = person('C'), d = person('D');
    for (const p of [c,d,b]) {
      p.x = other.centerX; p.y = other.centerY;
      p.shelterArrivalBuildingId = other.id;
      p.shelterArrivalTick = p === b ? 10 : 1;
    }
    hash.rebuild([c,d,b]);
    expect(coupleRoofBonus(pref(), other, hash)).toBe(0);
  });
  it('ranks actual local Brain sleep destinations without changing eligibility', () => {
    const sim = new Simulation({ seed: 'larder-food-contract',
      world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
      population: { bands: 1, peoplePerBand: 4 } });
    const actor = sim.livingPeople().find(p => !p.isChild)!;
    const brain = (sim as unknown as { brain: Brain }).brain;
    const original = brain.score.bind(brain);
    let context: BrainContext | undefined;
    const spy = vi.spyOn(brain, 'score').mockImplementation((p, ctx, onResearch) => {
      if (p === actor) context = ctx;
      return original(p, ctx, onResearch);
    });
    try {
      for (let i=0;i<sim.config.thinkInterval*3&&!context;i++) sim.step();
    } finally { spy.mockRestore(); }
    const ctx = context as BrainContext | undefined;
    if (!ctx) throw new Error('fixture did not capture actual scorer');
    const { a,b,relationships } = couple();
    // Use real scorer context, controlled local region and spatial fixtures.
    // Equal quality; shared roof three tiles farther away.
    a.x=20; a.y=20; a.householdId=null; b.householdId=null;
    a.needs.fatigue=70; a.lastHarmedTick=-10000; a.starvingSeen=null;
    const near=roof(21,19), shared=roof(24,19);
    b.x=shared.centerX; b.y=shared.centerY; b.targetBuildingId=shared.id;
    const peopleHash=new SpatialHash<Person>(); peopleHash.rebuild([a,b]);
    const buildingHash=new SpatialHash<Building>(); buildingHash.rebuild([near,shared]);
    const clock=new TimeManager(sim.config.time);
    const local: BrainContext={...ctx, time:clock, peopleById:new Map([[a.id,a],[b.id,b]]),
      peopleHash, buildingHash, buildings:[near,shared], buildingsById:new Map([[near.id,near],[shared.id,shared]]),
      relationships, dependentHunger:()=>0, householdsById:new Map(), sightRadius:12};
    const region=vi.spyOn(ctx.world,'sameRegion').mockReturnValue(true);
    try {
      expect(brain.score(a,local).found.restShelter?.id).toBe(shared.id);
      const old=relationships.edge(a.id,b.id); old.romance=0;
      expect(brain.score(a,local).found.restShelter?.id).toBe(near.id);
      old.romance=100;
      const blocker=person('blocker'); blocker.x=b.x; blocker.y=b.y;
      peopleHash.rebuild([a,b,blocker]);
      expect(brain.score(a,local).found.restShelter?.id).toBe(near.id);
      peopleHash.rebuild([a,b]); clock.tick=Math.floor(sim.config.time.ticksPerDay/2);
      expect(brain.score(a,local).found.restShelter?.id).toBe(near.id);
    } finally { region.mockRestore(); }
  });
});
