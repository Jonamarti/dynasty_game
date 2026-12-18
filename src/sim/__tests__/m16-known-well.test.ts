import { describe, expect, it } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import type { EntryGateObservation } from '../ai/DecisionTrace.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { SpatialHash } from '../core/SpatialHash.ts';
import { telemetry } from '../core/Telemetry.ts';
import { PlaceMemory } from '../social/PlaceMemory.ts';

/** Focus on one water-source choice without rolling any simulation seeds. */
function wellSearch() {
  const person = new Person('Well seeker', 12.5, 20.5, 1, new RNG('known-well'));
  person.placeMemory = new PlaceMemory(64, 64);
  const well = new Building(BUILDINGS.well!, 32, 20, 1);
  well.complete = true;
  const ctx = {
    world: { sameRegion: () => true, isFreshShore: () => false },
    shoreHash: new SpatialHash<{ x: number; y: number }>(8),
    buildings: [well],
    sightRadius: 5,
  } as unknown as BrainContext;
  const brain = new Brain();
  const find = (onGate?: (check: EntryGateObservation) => void) => (brain as unknown as {
    findWater: (person: Person, ctx: BrainContext, onGate?: (check: EntryGateObservation) => void) => { x: number; y: number } | null;
  }).findWater(person, ctx, onGate);
  return { person, well, find };
}

describe('M16: autonomous water discovery is situated', () => {
  it('does not target a remote well that was neither seen nor described', () => {
    const { person, well, find } = wellSearch();
    expect(person.distanceTo({ x: well.centerX, y: well.centerY })).toBeGreaterThan(5);
    expect(find()).toBeNull();
  });

  it('can walk to a previously seen well outside current sight', () => {
    const { person, well, find } = wellSearch();
    person.placeMemory.remember('building:well', well.centerX, well.centerY, 1, 2);
    expect(find()).toEqual({ x: well.centerX, y: well.centerY });
  });

  it('can choose a visible well without any earlier memory', () => {
    const { person, well, find } = wellSearch();
    person.x = well.centerX - 1;
    person.y = well.centerY;
    expect(find()).toEqual({ x: well.centerX, y: well.centerY });
  });

  it('reports a remote remembered well as known, not as an unknown water source', () => {
    const { person, well } = wellSearch();
    person.placeMemory.remember('building:well', well.centerX, well.centerY, 1, 2);
    const brain = new Brain() as unknown as {
      noteKnownTarget: (person: Person, action: string, x: number, y: number,
        kinds: readonly string[], sightRadius: number) => void;
    };
    telemetry.reset();
    telemetry.enable();
    try {
      brain.noteKnownTarget(person, 'drink', well.centerX, well.centerY,
        ['water', 'building:well'], 5);
      expect(telemetry.get('action_target_knowledge_checked')).toBe(1);
      expect(telemetry.get('action_target_knowledge_unknown')).toBe(0);
      expect(telemetry.get('action_target_knowledge_known')).toBe(1);
      expect(telemetry.get('action_target_knowledge_remembered_drink')).toBe(1);
    } finally {
      telemetry.disable();
      telemetry.reset();
    }
  });

  it('never targets a ruined or unfinished well even when remembered', () => {
    const { person, well, find } = wellSearch();
    person.placeMemory.remember('building:well', well.centerX, well.centerY, 1, 2);
    well.complete = false;
    expect(find()).toBeNull();
    well.complete = true;
    well.durability = 0; // ruined is derived from durability, not assignable
    expect(find()).toBeNull();
  });
});

describe('#234 V1c: actual water lookup provenance without arrival claims', () => {
  it('distinguishes no known offer, remembered well and visible well', () => {
    const { person, well, find } = wellSearch();
    const checks: EntryGateObservation[] = [];
    const read = () => find(check => checks.push(check));
    expect(read()).toBeNull();
    expect(checks[0]).toMatchObject({scope:'water_offer',status:'uncertain',reason:'no_known_offer',target:null});
    person.placeMemory.remember('building:well',well.centerX,well.centerY,1,2);
    expect(read()).toEqual({x:well.centerX,y:well.centerY});
    expect(checks[1]).toMatchObject({scope:'water_offer',status:'uncertain',reason:'arrival_not_checked',
      source:'well',knowledge:'remembered',buildingId:well.id});
    person.x=well.centerX-1;person.y=well.centerY;
    expect(read()).toEqual({x:well.centerX,y:well.centerY});
    expect(checks[2]).toMatchObject({scope:'water_offer',status:'uncertain',source:'well',knowledge:'visible'});
    well.durability=0;
    expect(read()).toBeNull();
    expect(checks[3]).toMatchObject({status:'uncertain',reason:'no_known_offer'});
  });
});
