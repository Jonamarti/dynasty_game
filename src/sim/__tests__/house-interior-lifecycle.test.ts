import { describe, expect, it, vi } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { Brain, setExperimentalCoveredWellTarget } from '../ai/Brain.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { applyHouseWalls, houseDoor, houseInteriorContains, houseInteriorTiles } from '../world/HouseInterior.ts';
import { BUILDINGS } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import { attachDecisionTrace } from '../ai/DecisionTrace.ts';
import { attachPhysicalTrace } from '../core/PhysicalTrace.ts';
import { evaluateWaterArrival } from '../core/WaterPolicy.ts';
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


function shelterFixture(thinkInterval?: number) {
  const sim = new Simulation({
    seed: 'house-lifecycle',
    ...(thinkInterval === undefined ? {} : {thinkInterval}),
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

describe('#234 strict room approach preserves the established end of autonomous shelter', () => {
  it.each([
    ['thirst', 46], ['hunger', 56], ['cold', 0],
  ] as const)('does not detour or recover outside after %s ends shelter', (need, value) => {
    const { sim, actor, site } = shelterFixture(997);
    setExperimentalShelterInterior(sim.world, true);
    actor.action = 'shelter';
    actor.targetBuildingId = site.id;
    actor.targetX = site.centerX;
    actor.targetY = site.centerY;
    actor.needs[need] = value;
    const before = [actor.x, actor.y];
    const trace = attachPhysicalTrace(actor);
    try {
      sim.step();
      const { effects } = trace.recorder.drain();
      expect(actor.action).toBe('idle');
      expect([actor.x, actor.y]).toEqual(before);
      expect(houseInteriorContains(site, actor.x, actor.y)).toBe(false);
      expect(effects.some(e => e.kind === 'fatigue_recovery' && e.action === 'shelter')).toBe(false);
    } finally { trace.detach(); }
  });

  it('does not apply the autonomous early exit to an explicit shelter order', () => {
    const {sim,actor,site} = shelterFixture();
    setExperimentalShelterInterior(sim.world, true);
    expect(sim.order(actor, 'shelter', {buildingId:site.id})).toBe(true);
    actor.needs.thirst = 46;
    const initial = [actor.x,actor.y];
    sim.step();
    expect(actor.action).toBe('shelter');
    expect([actor.x,actor.y]).not.toEqual(initial);
  });

  it('does not change legacy behavior for the same autonomous actor when the lab is off', () => {
    const {sim,actor,site} = shelterFixture(997);
    actor.action = 'shelter';
    actor.targetBuildingId = site.id;
    actor.targetX=site.centerX;actor.targetY=site.centerY;
    actor.needs.thirst = 46;
    const trace = attachPhysicalTrace(actor);
    try {
      sim.step();
      expect(actor.action).toBe('idle');
      expect(trace.recorder.drain().effects.some(e => e.kind === 'fatigue_recovery' && e.action === 'shelter')).toBe(true);
    } finally { trace.detach(); }
  });
});

function shelteredWaterFixture(activeWell: boolean) {
  const sim = new Simulation({
    seed: 'house-lifecycle',
    world: { width: 64, height: 64, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 6, startingTech: ['well'] },
    time: { startDay: 35 },
  });
  const actor = sim.livingPeople().find(p => !p.isChild && !p.isPlayer)!;
  // Scenario founders know wells, but the world placement index refreshes on a later tick.
  sim.knownTech.add('well');
  const hutDef = BUILDINGS.mud_hut!, wellDef = BUILDINGS.well!;
  for (let y = 4; y < sim.world.height - 8; y++) for (let x = 4; x < sim.world.width - 8; x++) {
    if (!sim.canPlace(hutDef, x, y)) continue;
    const inside = { x: x + 2.5, y: y + 2.5 };
    const nearby = [
      { x: x + hutDef.width, y: y + 2 },
      { x: x + 2, y: y + hutDef.height },
    ];
    // Reject a geometry with natural drinking water: it would make the
    // incomplete-well negative case indistinguishable from the positive.
    if (evaluateWaterArrival('fresh', inside.x, inside.y, sim.world, []).source !== null) continue;
    const spot = nearby.find(at => sim.canPlace(wellDef, at.x, at.y) &&
      sim.world.isWalkable(at.x + 0.5, at.y + 0.5) &&
      evaluateWaterArrival('fresh', at.x + 0.5, at.y + 0.5, sim.world, []).source === null);
    if (!spot) continue;
    const hut = sim.place('mud_hut', x, y, actor.bandId)!;
    const well = sim.place('well', spot.x, spot.y, actor.bandId);
    if (!well) throw new Error('Fixture well placement was refused');
    for (const [id, n] of Object.entries(hut.def.materials)) hut.delivered.add(id, n);
    expect(hut.addWork(hut.def.workTicks)).toBe(true);
    if (activeWell) {
      for (const [id, n] of Object.entries(well.def.materials)) well.delivered.add(id, n);
      expect(well.addWork(well.def.workTicks)).toBe(true);
    }
    const band = sim.bands.find(b => b.id === actor.bandId)!;
    applyHouseWalls(sim.world, hut, band, sim.peopleHash, true);
    expect(well.contains(inside.x, inside.y, 2)).toBe(true);
    return { sim, actor, hut, well, inside, outside: { x: spot.x + 0.5, y: spot.y + 0.5 } };
  }
  throw new Error('No dry geometry with a room tile within reach of an adjacent well');
}

describe('#234 V3: current-tile drinking is independent of roof coverage', () => {
  it.each([
    { label: 'under the roof within well reach', indoor: true, activeWell: true },
    { label: 'outside beside the same well', indoor: false, activeWell: true },
    { label: 'under the roof beside an unfinished well', indoor: true, activeWell: false },
  ])('$label', ({ indoor, activeWell }) => {
    const { sim, actor, hut, inside, outside } = shelteredWaterFixture(activeWell);
    const start = indoor ? inside : outside;
    moveTo(sim, actor, start.x, start.y);
    actor.needs.cold = 93;
    actor.needs.thirst = 70;
    actor.needs.hunger = actor.needs.fatigue = 5;
    expect(houseInteriorContains(hut, actor.x, actor.y)).toBe(indoor);
    // This stages the executor at a real arrival position. It is not
    // evidence that the NPC would rank this target or walk there.
    expect(sim.order(actor, 'drink', {})).toBe(true);
    const trace = attachPhysicalTrace(actor);
    try {
      sim.step();
      const { effects } = trace.recorder.drain();
      const { gateChecks } = trace.recorder.drainGates();
      const thermal = effects.find(e => e.kind === 'thermal_update');
      expect(thermal?.kind).toBe('thermal_update');
      if (thermal?.kind === 'thermal_update') {
        expect(thermal.buildingShelter > 0).toBe(indoor);
      }
      const water = effects.find(e => e.kind === 'water');
      if (activeWell) {
        expect(gateChecks.some(g => g.action === 'drink' && g.source === 'well')).toBe(true);
        expect(water?.kind).toBe('water');
        if (water?.kind === 'water') {
          expect(water.source).toBe('fresh');
          expect(water.thirstAfter).toBeLessThan(water.thirstBefore);
          expect(houseInteriorContains(hut, water.x, water.y)).toBe(indoor);
        }
      } else {
        expect(water).toBeUndefined();
        expect(gateChecks.some(g => g.action === 'drink' && g.reason === 'no_water')).toBe(true);
      }
    } finally { trace.detach(); }
  });
});

describe('#234 V3: select the real well without leaving the room when already in reach', () => {
  it.each([
    { indoor: true, enabled: true, expectedStay: true },
    { indoor: false, enabled: true, expectedStay: false },
    { indoor: true, enabled: false, expectedStay: false },
  ])('$indoor/$enabled', ({ indoor, enabled, expectedStay }) => {
      const { sim, actor, hut, well, inside, outside } = shelteredWaterFixture(true);
      const start = indoor ? inside : outside;
      setExperimentalCoveredWellTarget(sim.world, enabled);
      moveTo(sim, actor, start.x, start.y);
      actor.action = 'idle';
      actor.order = null;
      actor.needs.thirst = 70;
      actor.needs.hunger = actor.needs.fatigue = 5;
      const brain = (sim as unknown as { brain: Brain }).brain;
      const think = brain.think.bind(brain);
      let aimed: {x: number | null, y: number | null} | null = null;
      // Only constrain the choice to the already-scored drink here. This isolates
      // route setup, not priority against a depleting or dangerous body.
      const spy = vi.spyOn(brain, 'think').mockImplementation((p, ctx, allowed) => {
        if (p !== actor) return think(p, ctx, allowed);
        const choice = think(p, ctx, new Set(['drink']));
        if (choice === 'drink' && aimed === null) aimed = {x:p.targetX,y:p.targetY};
        return choice;
      });
      const trace = attachPhysicalTrace(actor);
      let observation: {x: number,y: number} | null = null;
      try {
        for (let i=0;i<60 && observation===null;i++){
          sim.step();
          const water=trace.recorder.drain().effects.find(e=>e.kind==='water'&&e.source==='fresh');
          if(water?.kind==='water')observation={x:water.x,y:water.y};
        }
      } finally { spy.mockRestore(); trace.detach(); }
      expect(aimed).toEqual(expectedStay ? start : {x:well.centerX,y:well.centerY});
      expect(observation).not.toBeNull();
      if(observation)expect(houseInteriorContains(hut,observation.x,observation.y)).toBe(expectedStay);
    },
  );
});

describe('#234 V3: spontaneous thirst and return-home interaction', () => {
  it('replays the same exposed first drink with the covered target off and on', () => {
    function replay(enabled: boolean) {
      const { sim, actor, hut, well, inside } = shelteredWaterFixture(true);
      setExperimentalCoveredWellTarget(sim.world, enabled);
      moveTo(sim, actor, inside.x, inside.y);
      actor.action = 'idle';
      actor.order = null;
      actor.needs.thirst = 70;
      actor.needs.hunger = actor.needs.fatigue = 5;
      const brain = (sim as unknown as { brain: Brain }).brain;
      const think = brain.think.bind(brain);
      const choices: string[] = [];
      let chosenDrink: { x: number | null; y: number | null; underRoof: boolean } | null = null;
      const spy = vi.spyOn(brain, 'think').mockImplementation((p, ctx, allowed) => {
        const choice = think(p, ctx, allowed);
        if (p === actor) {
          choices.push(choice ?? 'none');
          if (choice === 'drink' && chosenDrink === null) {
            chosenDrink = { x: p.targetX, y: p.targetY, underRoof: houseInteriorContains(hut, p.x, p.y) };
          }
        }
        return choice;
      });
      const trace = attachPhysicalTrace(actor);
      let drink: { underRoof: boolean; thirst: number; cold: number; tick: number } | null = null;
      try {
        for (let tick = 0; tick < 60 && drink === null; tick++) {
          sim.step();
          const water = trace.recorder.drain().effects.find(e => e.kind === 'water' && e.source === 'fresh');
          if (water?.kind === 'water') {
            drink = {
              underRoof: houseInteriorContains(hut, water.x, water.y),
              thirst: actor.needs.thirst, cold: actor.needs.cold, tick,
            };
          }
        }
      } finally { spy.mockRestore(); trace.detach(); }
      return { choices, chosenDrink, drink, wellCenter: { x: well.centerX, y: well.centerY } };
    }

    const control = replay(false);
    const covered = replay(true);
    // Diagnostic witness: if arbitration eventually changes, revisit the
    // causal claim and expected trace, rather than preserve this bad outcome.
    expect(covered).toEqual(control);
    expect(control.choices.slice(0, 2)).toEqual(['go_home', 'drink']);
    expect(control.chosenDrink).toEqual({ ...control.wellCenter, underRoof: false });
    expect(control.drink?.underRoof).toBe(false);
  });
});

it.each([false, true])('#234 separates physical cover from the assigned home: %s', resident => {
  const { sim, actor, hut, well, inside } = shelteredWaterFixture(true);
  const household = actor.householdId === null ? null : sim.householdsById.get(actor.householdId);
  if (!household) throw new Error('Missing fixture household');
  expect(household.homeBuildingId).toBeNull();
  if (resident) household.homeBuildingId = hut.id;
  setExperimentalCoveredWellTarget(sim.world, true);
  moveTo(sim, actor, inside.x, inside.y);
  actor.action = 'idle';
  actor.order = null;
  actor.needs.thirst = 70;
  actor.needs.hunger = actor.needs.fatigue = 5;
  const trace = attachDecisionTrace(actor), physics = attachPhysicalTrace(actor);
  let protectedDrink: boolean | null = null;
  try {
    for (let i = 0; i < 60 && protectedDrink === null; i++) {
      sim.step();
      const effect = physics.recorder.drain().effects.find(e => e.kind === 'water' && e.source === 'fresh');
      if (effect?.kind === 'water') protectedDrink = houseInteriorContains(hut, effect.x, effect.y);
    }
    const { decisions, droppedDecisions } = trace.recorder.drain();
    expect(droppedDecisions).toBe(0);
    const first = decisions[0]!;
    expect(first.allowed).toBeNull();
    expect(first.entryChecks).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'drink', source: 'well', buildingId: well.id, knowledge: 'visible' }),
    ]));
    expect(first.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'drink', permitted: true, admitted: true, inFinalPool: resident }),
    ]));
    expect(first.preferredDrive).toBe(resident ? 'thirst' : 'home');
    expect(first.chosen).toBe(resident ? 'drink' : 'go_home');
    if (!resident) {
      expect(first.rows).toEqual(expect.arrayContaining([
        expect.objectContaining({ action: 'go_home', inFinalPool: true }),
      ]));
      const later = decisions.find(d => d.chosen === 'drink')!;
      expect(later.tick).toBeGreaterThan(first.tick);
      expect(houseInteriorContains(hut, later.atChoice.x, later.atChoice.y)).toBe(false);
    }
    expect(protectedDrink).toBe(resident);
  } finally { trace.detach(); physics.detach(); }
});

it.each(['dominant', 'eligible_union', 'joint'] as const)('#234 guest roof and hungry infant: %s', mode => {
  const { sim, actor, hut, inside } = shelteredWaterFixture(true);
  const brain=(sim as unknown as {brain:Brain}).brain;
  brain.setExperimentalEntryPolicy('thirst_gate');
  brain.setExperimentalArbitrationPolicy(mode);
  setExperimentalCoveredWellTarget(sim.world,true);
  moveTo(sim,actor,inside.x,inside.y);
  actor.action='idle';actor.order=null;actor.sex='female';
  actor.needs.thirst=70;actor.needs.hunger=actor.needs.fatigue=5;
  const baby=sim.livingPeople().find(p=>p.id!==actor.id)!;
  actor.childIds=[baby.id];baby.motherId=actor.id;baby.age=0;baby.bandId=actor.bandId;
  baby.needs.hunger=100;baby.needs.thirst=100;
  moveTo(sim,baby,inside.x,inside.y);
  const decision=attachDecisionTrace(actor), body=attachPhysicalTrace(actor);
  const before=baby.lastNursedTick;
  let drank=false;
  try {
    for(let i=0;i<60&&baby.lastNursedTick===before;i++){
      sim.step();
      drank ||= body.recorder.drain().effects.some(e=>e.kind==='water'&&e.source==='fresh');
    }
    const first=decision.recorder.drain().decisions[0];
    expect(first?.chosen).toBe('nurse');
    expect(first?.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'nurse', inFinalPool: true }),
      expect.objectContaining({ action: 'drink', inFinalPool: mode !== 'dominant' }),
    ]));
    expect(baby.lastNursedTick).toBeGreaterThan(before);
    expect(baby.needs.thirst).toBeLessThan(100);
    expect(drank).toBe(false);
    expect(houseInteriorContains(hut,actor.x,actor.y)).toBe(true);
  } finally {decision.detach();body.detach();}
});

it.each(['dominant', 'eligible_union', 'joint'] as const)('#234 guest roof explicit travel order: %s', mode => {
  const { sim, actor, well, inside } = shelteredWaterFixture(true);
  const brain=(sim as unknown as {brain:Brain}).brain;
  brain.setExperimentalEntryPolicy('thirst_gate');
  brain.setExperimentalArbitrationPolicy(mode);
  setExperimentalCoveredWellTarget(sim.world,true);
  moveTo(sim,actor,inside.x,inside.y);
  actor.action='idle';actor.order=null;
  actor.needs.thirst=70;actor.needs.hunger=actor.needs.fatigue=5;
  expect(sim.order(actor,'goto',{x:well.centerX,y:well.centerY})).toBe(true);
  const body=attachPhysicalTrace(actor);
  try{
    sim.step();
    expect(actor.order).toBe('goto');
    expect(actor.action).toBe('goto');
    expect(body.recorder.drain().effects.some(e=>e.kind==='water')).toBe(false);
  } finally {body.detach();}
});

it.each([
  {mode:'dominant', awake:true}, {mode:'eligible_union', awake:true},
  {mode:'joint', awake:true}, {mode:'eligible_union', awake:false},
] as const)('#234 guest roof fresh danger: $mode/$awake', ({mode,awake}) => {
 const {sim,actor,inside}=shelteredWaterFixture(true);
 const brain=(sim as unknown as {brain:Brain}).brain;
 brain.setExperimentalEntryPolicy('thirst_gate');
 brain.setExperimentalArbitrationPolicy(mode);
 setExperimentalCoveredWellTarget(sim.world,true);
 moveTo(sim,actor,inside.x,inside.y);
 actor.action='idle';actor.order=null;
 actor.needs.thirst=70;actor.needs.hunger=actor.needs.fatigue=5;
 const opponent=sim.livingPeople().find(p=>p.id!==actor.id&&!p.isChild)!;
 moveTo(sim,opponent,inside.x+0.25,inside.y);
 actor.lastHarmedBy=opponent.id;actor.lastHarmedTick=sim.time.tick;
 opponent.action='attack';opponent.targetPersonId=actor.id;
 if(!awake)opponent.knockedOutUntil=sim.time.tick+50;
 const decision=attachDecisionTrace(actor),trace=attachPhysicalTrace(actor);
 try{
  sim.step();
  const first=decision.recorder.drain().decisions[0];
  const effects=trace.recorder.drain().effects.filter(e=>e.kind==='water');
  if(awake){
   expect(first?.chosen).toBe('flee');
   expect(first?.source).toBe(mode==='dominant'?'utility_choice':'immediate_defence');
   if(mode!=='dominant')expect(first?.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({ action:'drink', inFinalPool:true }),
   ]));
   expect(effects).toHaveLength(0);
  }else{
   expect(first?.chosen).toBe('drink');
   expect(first?.source).toBe('urgent_drink');
   expect(effects).toHaveLength(1);
  }
 }finally{decision.detach();trace.detach();}
});

it.each([
  {mode:'dominant', activeWell:false},{mode:'eligible_union', activeWell:false},{mode:'joint', activeWell:false},
  {mode:'dominant', activeWell:true},{mode:'eligible_union', activeWell:true},{mode:'joint', activeWell:true},
] as const)('#234 late winter under guest roof: $mode/$activeWell', ({mode,activeWell}) => {
  const {sim,actor,inside,hut}=shelteredWaterFixture(activeWell);
  const brain=(sim as unknown as {brain:Brain}).brain;
  brain.setExperimentalEntryPolicy('thirst_gate');
  brain.setExperimentalArbitrationPolicy(mode);
  setExperimentalCoveredWellTarget(sim.world,true);
  moveTo(sim,actor,inside.x,inside.y);
  actor.action='idle';actor.order=null;
  actor.needs.thirst=75;actor.needs.hunger=5;actor.needs.cold=85;actor.needs.fatigue=85;
  const decision=attachDecisionTrace(actor),trace=attachPhysicalTrace(actor);
  let underRoofDrink:boolean|null=null,drinkTick:number|null=null,coveredWarmth=false;
  try{
   for(let i=0;i<60&&underRoofDrink===null;i++){
    sim.step();
    const {effects}=trace.recorder.drain();
    coveredWarmth ||= effects.some(e=>e.kind==='thermal_update'&&e.buildingShelter>0);
    const water=effects.find(e=>e.kind==='water'&&e.source==='fresh');
    if(water?.kind==='water'){underRoofDrink=houseInteriorContains(hut,water.x,water.y);drinkTick=sim.time.tick;}
   }
   const observations=decision.recorder.drain().decisions;
   const first=observations[0];
   expect(first?.preferredDrive).toBe('warmth');
   expect(first?.entryChecks).toEqual(expect.arrayContaining([
    expect.objectContaining({scope:'water_offer',source:activeWell?'well':'shore',knowledge:'visible'}),
   ]));
   if(mode==='dominant'||!activeWell){
    expect(first?.chosen).toBe('shelter');
    expect(first?.source).toBe(mode==='dominant'?'utility_choice':'retain_covered_shelter');
    expect(coveredWarmth).toBe(true);
    if(mode==='dominant'){
     expect(underRoofDrink).toBeNull();
    }else{
     // The rule does not lock the actor indefinitely under cover. Once
     // actual utility changes, a real trip to the visible shore is allowed.
     const later=observations.find(d=>d.chosen==='drink')!;
     expect(later.tick).toBeGreaterThan(first!.tick);
     expect(later.atChoice.needs.cold).toBeLessThan(first!.atChoice.needs.cold);
     expect(drinkTick).toBeGreaterThan(later.tick);
     expect(underRoofDrink).toBe(false);
    }
   }else{
    expect(first?.chosen).toBe('drink');
    expect(first?.source).toBe('urgent_drink');
    expect(underRoofDrink).toBe(true);
    expect(actor.needs.thirst).toBeLessThan(75);
   }
  }finally{decision.detach();trace.detach();}
});
