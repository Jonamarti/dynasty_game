import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { applyHouseWalls, houseDoor, houseInteriorContains, houseInteriorTiles } from '../world/HouseInterior.ts';
import { BUILDINGS } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import { attachPhysicalTrace } from '../core/PhysicalTrace.ts';
import { hasRoomFor } from '../ai/Occupancy.ts';
import { setExperimentalShelterInterior } from '../systems/ActionSystem.ts';

function moveTo(sim: Simulation, person: Person, x: number, y: number): void {
  sim.peopleHash.remove(person);
  person.x = x;
  person.y = y;
  person.targetX = x;
  person.targetY = y;
  sim.peopleHash.insert(person);
}

function siteFor(sim: Simulation, defId: string, bandId: number): Building {
  const def = BUILDINGS[defId]!;
  for (let y = 4; y < sim.world.height - def.height - 4; y++) {
    for (let x = 4; x < sim.world.width - def.width - 4; x++) {
      if (!sim.canPlace(def, x, y)) continue;
      const exits = [
        [x + Math.floor(def.width / 2), y - 1],
        [x + def.width, y + Math.floor(def.height / 2)],
        [x + Math.floor(def.width / 2), y + def.height],
        [x - 1, y + Math.floor(def.height / 2)],
      ];
      if (!exits.every(([ex, ey]) => sim.world.isWalkable(ex!, ey!))) continue;
      return sim.place(defId, x, y, bandId)!;
    }
  }
  throw new Error(`No ${defId} site with walkable approaches`);
}

function outsideDoor(door: ReturnType<typeof houseDoor>): { x: number; y: number } {
  if (door.side === 'north') return { x: door.x + 0.5, y: door.y - 0.5 };
  if (door.side === 'south') return { x: door.x + 0.5, y: door.y + 1.5 };
  if (door.side === 'east') return { x: door.x + 1.5, y: door.y + 0.5 };
  return { x: door.x - 0.5, y: door.y + 0.5 };
}

describe('house lifecycle integration', () => {
  it('builds walls, reloads them from JSON, walks through the door to sleep, ruins and repairs', () => {
    const sim = new Simulation({
      seed: 'house-lifecycle',
      world: { width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4 },
      population: { bands: 2, peoplePerBand: 4 },
    });
    const owner = sim.livingPeople().find(person => person.bandId === 1)!;
    const site = siteFor(sim, 'mud_hut', owner.bandId);
    for (const [itemId, amount] of Object.entries(site.def.materials)) site.delivered.add(itemId, amount);
    site.progress = site.def.workTicks - 1;
    moveTo(sim, owner, site.centerX, site.centerY);
    owner.needs.hunger = owner.needs.thirst = owner.needs.cold = owner.needs.fatigue = 0;
    expect(sim.order(owner, 'build', { buildingId: site.id })).toBe(true);
    for (let tick = 0; tick < 20 && !site.complete; tick++) sim.step();
    expect(site.complete).toBe(true);
    expect(site.wallsApplied).toBe(true);
    const anchor = sim.bands.find(band => band.id === owner.bandId)!;
    const door = houseDoor(site, anchor);
    expect(site.interiorDoorSide).toBe(door.side);
    expect(sim.world.isHouseWallBlocked(site.x, site.y)).toBe(true);
    expect(sim.world.isWalkable(door.x, door.y)).toBe(true);

    const checkpoint = JSON.parse(JSON.stringify(toCheckpointRecord(sim)));
    const loaded = Simulation.fromCheckpointRecord(checkpoint);
    const loadedSite = loaded.buildingsById.get(site.id)!;
    const loadedOwner = loaded.peopleById.get(owner.id)!;
    expect(loadedSite.wallsApplied).toBe(true);
    expect(loadedSite.interiorDoorSide).toBe(door.side);
    expect(loaded.world.isHouseWallBlocked(site.x, site.y)).toBe(true);
    expect(loaded.world.isWalkable(door.x, door.y)).toBe(true);

    const loadedAnchor = loaded.bands.find(band => band.id === loadedOwner.bandId)!;
    const savedDoor = houseDoor(loadedSite, loadedAnchor);
    const outside = outsideDoor(savedDoor);
    moveTo(loaded, loadedOwner, outside.x, outside.y);
    loadedOwner.needs.fatigue = 80;
    expect(loaded.order(loadedOwner, 'sleep', { buildingId: loadedSite.id })).toBe(true);
    for (let tick = 0; tick < 100 && !houseInteriorContains(loadedSite, loadedOwner.x, loadedOwner.y); tick++) loaded.step();
    expect(houseInteriorContains(loadedSite, loadedOwner.x, loadedOwner.y)).toBe(true);

    const attacker = loaded.livingPeople().find(person => person.bandId === 0)!;
    moveTo(loaded, attacker, outside.x, outside.y);
    attacker.needs.hunger = attacker.needs.thirst = attacker.needs.cold = attacker.needs.fatigue = 0;
    loadedSite.durability = 0.001;
    expect(loaded.order(attacker, 'sabotage', { buildingId: loadedSite.id })).toBe(true);
    for (let tick = 0; tick < 200 && !loadedSite.ruined; tick++) loaded.step();
    expect(loadedSite.ruined).toBe(true);
    expect(loadedSite.wallsApplied).toBe(false);
    expect(loaded.world.isHouseWallBlocked(site.x, site.y)).toBe(false);

    loadedSite.durability = loadedSite.def.workTicks - 0.001;
    moveTo(loaded, loadedOwner, loadedSite.centerX, loadedSite.centerY);
    loadedOwner.needs.hunger = loadedOwner.needs.thirst = loadedOwner.needs.cold = loadedOwner.needs.fatigue = 0;
    expect(loaded.order(loadedOwner, 'build', { buildingId: loadedSite.id })).toBe(true);
    loaded.step();
    expect(loadedSite.soundness).toBe(1);
    expect(loadedSite.wallsApplied).toBe(true);
    expect(loaded.world.isHouseWallBlocked(site.x, site.y)).toBe(true);
    expect(loaded.world.isWalkable(door.x, door.y)).toBe(true);
  });
});


function shelterFixture() {
  const sim = new Simulation({
    seed: 'house-lifecycle',
    world: { width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 6 },
    time: { startDay: 35 },
  });
  const actor = sim.livingPeople().find(p => !p.isChild && !p.isPlayer)!;
  const site = siteFor(sim, 'mud_hut', actor.bandId);
  for (const [id, n] of Object.entries(site.def.materials)) site.delivered.add(id, n);
  expect(site.addWork(site.def.workTicks)).toBe(true);
  const band = sim.bands.find(b => b.id === actor.bandId)!;
  const door = houseDoor(site, band);
  applyHouseWalls(sim.world, site, band, sim.peopleHash, true);
  // Start at the real doorway, inside the building's footprint but not
  // inside the room. Keep heat, movement, and admission at production rules.
  moveTo(sim, actor, door.x + 0.25, door.y + 0.25);
  actor.needs.cold = 98;
  actor.needs.hunger = actor.needs.thirst = 0;
  actor.needs.fatigue = 88;
  expect(site.def.interior).toBeDefined();
  expect(site.def.roofed).toBeUndefined();
  expect(site.contains(actor.x, actor.y)).toBe(true);
  expect(houseInteriorContains(site, actor.x, actor.y)).toBe(false);
  return { sim, actor, site };
}

function checkShelterCrossing(sim: Simulation, actor: Person, site: Building) {
  const trace = attachPhysicalTrace(actor);
  let protectedAt: number | null = null;
  let restedAt: number | null = null;
  try {
    for (let i = 0; i < 30 && (protectedAt === null || restedAt === null); i++) {
      const wasInside = houseInteriorContains(site, actor.x, actor.y);
      sim.step();
      const { effects, droppedEffects } = trace.recorder.drain();
      expect(droppedEffects).toBe(0);
      for (const event of effects) {
        if (event.kind === 'thermal_update' && event.buildingShelter > 0) {
          expect(wasInside).toBe(true);
          protectedAt ??= sim.time.tick;
        }
        if (event.kind === 'fatigue_recovery' && event.action === 'shelter') {
          expect(event.buildingId).toBe(site.id);
          // Movement belongs to earlier ticks; a footprint alone cannot
          // produce recovery (the old bug was exactly this false effect).
          expect(wasInside).toBe(true);
          expect(event.fatigueAfter).toBeLessThan(event.fatigueBefore);
          restedAt ??= sim.time.tick;
        }
      }
    }
  } finally { trace.detach(); }
  expect(houseInteriorContains(site, actor.x, actor.y)).toBe(true);
  expect(protectedAt).not.toBeNull();
  expect(restedAt).not.toBeNull();
  return { protectedAt, restedAt, x: actor.x, y: actor.y, needs: actor.needs };
}

describe('shelter distinguishes a doorway footprint from a covered room', () => {
  it('does not silently activate the lab on a fresh world or after loading', () => {
    const { sim, actor, site } = shelterFixture();
    expect(sim.order(actor, 'shelter', { buildingId: site.id })).toBe(true);
    setExperimentalShelterInterior(sim.world, true);
    const saved = toCheckpointRecord(sim);
    const legacy = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(saved)));
    const explicitOff = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(saved)));
    setExperimentalShelterInterior(explicitOff.world, false);
    const playerLegacy = legacy.peopleById.get(actor.id)!;
    const playerOff = explicitOff.peopleById.get(actor.id)!;
    for (let i=0; i<5; i++) { legacy.step(); explicitOff.step(); }
    expect(toCheckpointRecord(legacy)).toEqual(toCheckpointRecord(explicitOff));
    expect(houseInteriorContains(legacy.buildingsById.get(site.id)!, playerLegacy.x, playerLegacy.y)).toBe(false);
    expect(playerLegacy.x).toBe(playerOff.x);
    expect(playerLegacy.y).toBe(playerOff.y);
  });

  it('walks inside before shelter recovery and does the same after a JSON restore', () => {
    const { sim, actor, site } = shelterFixture();
    expect(hasRoomFor(site, actor, sim.peopleHash)).toBe(true);
    setExperimentalShelterInterior(sim.world, true);
    expect(sim.order(actor, 'shelter', { buildingId: site.id })).toBe(true);
    const loaded = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(sim))));
    setExperimentalShelterInterior(loaded.world, true);
    const expected = checkShelterCrossing(sim, actor, site);
    expect(checkShelterCrossing(loaded, loaded.peopleById.get(actor.id)!, loaded.buildingsById.get(site.id)!))
      .toEqual(expected);
  });

  it('does not recover, enter, or gain protection when the roof is full', () => {
    const { sim, actor, site } = shelterFixture();
    setExperimentalShelterInterior(sim.world, true);
    const tile = houseInteriorTiles(site)[0]!;
    const adults = sim.livingPeople().filter(p => p.id !== actor.id).slice(0, site.def.places!);
    expect(adults).toHaveLength(site.def.places!);
    for (const p of adults) {
      moveTo(sim, p, tile.x + 0.5, tile.y + 0.5);
      p.needs.fatigue = 80;
      p.needs.hunger = p.needs.thirst = 0;
      expect(sim.order(p, 'rest', {})).toBe(true);
    }
    expect(hasRoomFor(site, actor, sim.peopleHash)).toBe(false);
    // The order layer itself can refuse admission. Verify it preserves state;
    // otherwise the normal executor must stop the already issued intent.
    const accepted = sim.order(actor, 'shelter', { buildingId: site.id });
    const trace = attachPhysicalTrace(actor);
    try {
      sim.step();
      const { effects } = trace.recorder.drain();
      expect(houseInteriorContains(site, actor.x, actor.y)).toBe(false);
      expect(effects.some(e => e.kind === 'fatigue_recovery' && e.action === 'shelter')).toBe(false);
      expect(effects.some(e => e.kind === 'thermal_update' && e.buildingShelter > 0)).toBe(false);
      if (accepted) expect(effects.some(e => e.kind === 'stop_notice' && e.reason === 'roof_full')).toBe(true);
    } finally { trace.detach(); }
  });
});
