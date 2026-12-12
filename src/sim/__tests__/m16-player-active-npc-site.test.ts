import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { RNG } from '../core/RNG.ts';
import { canTake, itemCapacityFor } from '../core/Carry.ts';
import type { Building } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import { planBuildings } from '../systems/BandConstructionPlanner.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

function fixture(kind = 'windbreak') {
  const sim = new Simulation({
    seed: 'm16-player-sites-not-dropped',
    world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20,
      gameHerds: 0, predators: 0, edgeReserve: 0, edgeEntryChance: 0 },
    time: { startDay: 6 },
    population: { bands: 1, peoplePerBand: 6, conceptionChance: 0 },
    needs: { hungerRate: 0, thirstRate: 0, fatigueRate: 0, coldRate: 0 },
  });
  const player = sim.possess(sim.livingPeople().find(p => !p.isChild)!);
  const sponsor = sim.livingPeople().find(p => p.id !== player.id && p.bandId === player.bandId)!;
  let site: Building | null = null;
  for (let ring = 2; ring <= 20 && !site; ring++) {
    for (let dy = -ring; dy <= ring && !site; dy++) {
      for (let dx = -ring; dx <= ring && !site; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = Math.round(player.x) + dx;
        const y = Math.round(player.y) + dy;
        if (x < 2 || y < 2 || x >= 44 || y >= 44) continue;
        if (!sim.world.sameRegion(player.x, player.y, x + 1, y + 1)) continue;
        site = sim.place(kind, x, y, player.bandId, sponsor.id);
      }
    }
  }
  if (!site) throw new Error('No reachable construction footprint');
  expect(site.playerPlaced).toBe(false);
  return { sim, player, sponsor, site };
}

function observe(sim: Simulation, site: Building, offset: number) {
  sim.time.tick = offset * sim.config.time.ticksPerDay;
  const band = sim.bands.find(b => b.id === site.ownerBandId)!;
  // Actual planner and retirement callback; no new placement, other daily
  // policies or unrelated action choices in these isolated expiry cases.
  const ctx = {
    buildings: sim.buildings.filter(b => b.id === site.id),
    rng: new RNG(1),
    place: () => null,
    personById: (id: number) => sim.peopleById.get(id),
    day: sim.time.day,
    tick: sim.time.tick,
    abandonSite: (b: Building) => sim['abandonSite'](b),
    constructionSupply: { nodeById: (id: number) => sim.nodesById.get(id), carry: sim.config.carry },
  };
  planBuildings(band, sim.livingPeople().filter(p => p.bandId === band.id), ctx,
    sim.bandSystem.chiefByBand, sim.bandSystem['siteProgress']);
}

function exists(sim: Simulation, site: Building) {
  return sim.buildingsById.get(site.id) === site && sim.buildings.includes(site);
}

function stop(person: Person) {
  person.clearTarget();
  person.forgetPlans();
  person.action = 'idle';
}

function emptyPack(person: Person) {
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.equipment = {};
  person.carryContainerCapacity = 0;
  person.armsTaken = 0;
  person.pregnant = false;
}

function partial(site: Building) {
  for (const [id, count] of Object.entries(site.def.materials)) site.delivered.add(id, count);
  expect(site.addWork(site.def.workTicks / 2)).toBe(false);
  expect(site.completion).toBe(0.5);
}

function recovered(sim: Simulation, site: Building, previousIds: Set<number>) {
  const piles = sim.piles.filter(p => !previousIds.has(p.id));
  const counts: Record<string, number> = {};
  for (const p of piles) {
    expect([p.x, p.y, p.ownerId]).toEqual([Math.round(site.centerX), Math.round(site.centerY), null]);
    expect(sim.pilesById.get(p.id)).toBe(p);
    for (const [id, count] of p.contents.entries()) counts[id] = (counts[id] ?? 0) + count;
  }
  expect(counts).toEqual(site.def.materials);
  expect(site.delivered.total).toBe(0);
  expect(exists(sim, site)).toBe(false);
  return piles;
}

describe('M16 #187: the player can work on an NPC-origin construction without it vanishing', () => {
  it('survives the actual daily planner boundary and does real construction work', () => {
    const { sim, player, site } = fixture();
    partial(site);
    observe(sim, site, 0);
    observe(sim, site, 3);
    stop(player);
    player.x = site.centerX;
    player.y = site.centerY;
    player.pregnant = false;
    player.needs.hunger = player.needs.thirst = player.needs.cold = player.needs.fatigue = 0;
    sim.peopleHash.rebuild(sim.people);
    expect(sim.order(player, 'build', { buildingId: site.id })).toBe(true);
    // Day 12 is an actual planning day and six days since the initial mark.
    sim.time.tick = 6 * sim.config.time.ticksPerDay - 1;
    const before = site.progress;
    sim.step();
    expect(exists(sim, site)).toBe(true);
    for (let i = 0; i < 10 && site.progress === before; i++) sim.step();
    expect(site.progress).toBeGreaterThan(before);
    expect(site.playerPlaced).toBe(false);
  });

  it('renews the six-day observation but still retires a genuinely stopped project', () => {
    const { sim, player, site } = fixture();
    partial(site);
    observe(sim, site, 0);
    observe(sim, site, 3);
    expect(sim.order(player, 'build', { buildingId: site.id })).toBe(true);
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    expect(site.completion).toBe(0.5);
    stop(player);
    observe(sim, site, 9);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 12);
    expect(exists(sim, site)).toBe(false);
  });

  it('protects a site-specific gather trip and valid need-interrupted player order', () => {
    const { sim, player, site } = fixture();
    const source = sim.nodes.find(n => n.itemId === 'sticks' && !n.depleted)!;
    expect(source).toBeDefined();
    observe(sim, site, 0);
    observe(sim, site, 3);
    // Exact target contract set by Brain.setup for ordered site gathering.
    stop(player);
    player.order = 'build';
    player.action = 'gather';
    player.targetBuildingId = site.id;
    player.targetNodeId = source.id;
    player.targetX = source.x;
    player.targetY = source.y;
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    sim['noteStop'](player, 'gather', 'thirsty');
    player.clearTarget();
    player.clearOrder();
    player.action = 'idle';
    expect(player.resume?.buildingId).toBe(site.id);
    observe(sim, site, 9);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 12);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 15);
    expect(player.resume!.expiresAt).toBeLessThan(sim.time.tick);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 18);
    expect(exists(sim, site)).toBe(false);
  });

  it('does not renew the clock merely because the player backed the site or rests there', () => {
    const { sim, player, site } = fixture();
    site.backers.push(player.id);
    observe(sim, site, 0);
    observe(sim, site, 3);
    player.action = 'rest';
    player.targetBuildingId = site.id;
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(false);
  });

  it('does not renew the clock for work on another site', () => {
    const { sim, player, site } = fixture();
    const other = sim.buildings.find(b => b.id !== site.id)!;
    expect(other).toBeDefined();
    observe(sim, site, 0);
    observe(sim, site, 3);
    player.action = 'build';
    player.targetBuildingId = other.id;
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(false);
  });

  // #200 supersedes only the former NPC-policy placeholder. The player
  // regressions above and below are unchanged. These cases isolate the real
  // planner at its normal cadence; no need to fake progress to keep a site.
  it('keeps an NPC-origin site while an unordered NPC builds, then retires it after real inactivity', () => {
    const { sim, player, sponsor, site } = fixture();
    stop(player);
    stop(sponsor);
    sponsor.age = 25 * sponsor.daysPerYear;
    expect(sponsor.isPlayer).toBe(false);
    expect(sponsor.order).toBeNull();
    partial(site);
    observe(sim, site, 0);
    observe(sim, site, 3);
    sponsor.action = 'build';
    sponsor.targetBuildingId = site.id;
    sponsor.targetX = site.centerX;
    sponsor.targetY = site.centerY;
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    expect(site.completion).toBe(0.5);
    stop(sponsor);
    const previousIds = new Set(sim.piles.map(p => p.id));
    observe(sim, site, 9);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 12);
    recovered(sim, site, previousIds);
  });

  it('protects the exact named gather trip and a second NPC hauling to that site', () => {
    const { sim, player, sponsor, site } = fixture();
    const source = sim.nodes.find(n => n.itemId === 'sticks' && !n.depleted)!;
    expect(source).toBeDefined();
    const worker = sim.livingPeople().find(p => p !== player && p !== sponsor && p.bandId === site.ownerBandId)!;
    expect(worker).toBeDefined();
    for (const p of [player, sponsor, worker]) stop(p);
    for (const p of [sponsor, worker]) {
      p.age = 25 * p.daysPerYear;
      emptyPack(p);
      expect(p.isPlayer).toBe(false);
      expect(p.order).toBeNull();
    }
    observe(sim, site, 0);
    observe(sim, site, 3);
    sponsor.action = 'gather';
    sponsor.targetBuildingId = site.id;
    sponsor.targetNodeId = source.id;
    sponsor.targetX = source.x;
    sponsor.targetY = source.y;
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    stop(sponsor);
    worker.action = 'haul';
    expect(canTake(worker, sim.config.carry, 'sticks', 1)).toBe(true);
    worker.inventory.add('sticks', 1);
    expect(site.wants(worker.inventory)).toBe(true);
    worker.targetBuildingId = site.id;
    worker.targetX = site.centerX;
    worker.targetY = site.centerY;
    observe(sim, site, 9);
    expect(exists(sim, site)).toBe(true);
    stop(worker);
    observe(sim, site, 12);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 15);
    expect(exists(sim, site)).toBe(false);
  });

  it.each(['historical', 'unrelated', 'carried'] as const)('does not renew for an NPC without live site work (%s)', mode => {
    const { sim, player, sponsor, site } = fixture();
    stop(player);
    stop(sponsor);
    sponsor.age = 25 * sponsor.daysPerYear;
    site.backers.push(sponsor.id);
    observe(sim, site, 0);
    observe(sim, site, 3);
    if (mode === 'historical') {
      sponsor.action = 'rest';
      sponsor.targetBuildingId = site.id;
    } else if (mode === 'unrelated') {
      sponsor.action = 'gather';
      const source = sim.nodes.find(n => n.itemId === 'sticks' && !n.depleted)!;
      expect(source).toBeDefined();
      sponsor.targetNodeId = source.id;
      sponsor.targetX = source.x;
      sponsor.targetY = source.y;
      expect(sponsor.targetBuildingId).toBeNull();
    } else {
      sponsor.action = 'build';
      sponsor.targetBuildingId = site.id;
      sponsor.carriedBy = player.id;
    }
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(false);
  });

  it.each(['haul-empty', 'haul-unneeded', 'build-empty', 'gather-missing',
    'gather-depleted', 'gather-unneeded', 'gather-item-full', 'gather-pack-full',
    'dig-no-earth', 'pile-no-earth'] as const)('does not renew an impossible NPC site task (%s)', mode => {
    const { sim, player, sponsor, site } = fixture();
    stop(player);
    stop(sponsor);
    sponsor.age = 25 * sponsor.daysPerYear;
    emptyPack(sponsor);
    const source = sim.nodes.find(n => n.itemId === 'sticks' && !n.depleted)!;
    expect(source).toBeDefined();
    expect(site.stillNeeds('sticks')).toBeGreaterThan(0);
    sponsor.targetBuildingId = site.id;
    sponsor.targetX = site.centerX;
    sponsor.targetY = site.centerY;
    if (mode === 'haul-empty' || mode === 'haul-unneeded') {
      sponsor.action = 'haul';
      if (mode === 'haul-unneeded') {
        site.delivered.add('sticks', site.def.materials.sticks!);
        sponsor.inventory.add('sticks', 1);
      }
      expect(site.wants(sponsor.inventory)).toBe(false);
    } else if (mode === 'build-empty') {
      sponsor.action = 'build';
      expect(site.materialsReady || site.wants(sponsor.inventory)).toBe(false);
    } else if (mode.startsWith('gather-')) {
      sponsor.action = 'gather';
      sponsor.targetNodeId = mode === 'gather-missing' ? -1 : source.id;
      sponsor.targetX = source.x;
      sponsor.targetY = source.y;
      if (mode === 'gather-depleted') source.amount = 0;
      if (mode === 'gather-unneeded') site.delivered.add('sticks', site.def.materials.sticks!);
      if (mode === 'gather-item-full') {
        const cap = itemCapacityFor(sponsor, sim.config.carry, 'sticks');
        expect(cap).toBeGreaterThan(0);
        expect(cap).toBeLessThan(sponsor.carryCapacity);
        expect(canTake(sponsor, sim.config.carry, 'sticks', cap)).toBe(true);
        sponsor.inventory.add('sticks', cap);
      }
      if (mode === 'gather-pack-full') {
        let room = sponsor.carryCapacity;
        for (const id of ['thatch', 'mud', 'flint', 'earth', 'berries']) {
          const count = Math.min(room, itemCapacityFor(sponsor, sim.config.carry, id));
          expect(canTake(sponsor, sim.config.carry, id, count)).toBe(true);
          sponsor.inventory.add(id, count);
          room -= count;
        }
        expect(room).toBe(0);
        expect(sponsor.isLaden).toBe(true);
        expect(sponsor.inventory.count('sticks')).toBe(0);
      }
    } else {
      sponsor.action = mode === 'dig-no-earth' ? 'dig' : 'pile';
      sponsor.inventory.add('sticks', 1);
      expect(site.earth).toBeNull();
    }
    expect(sponsor.order).toBeNull();
    observe(sim, site, 0);
    observe(sim, site, 3);
    const previousIds = new Set(sim.piles.map(p => p.id));
    const delivered = Object.fromEntries(site.delivered.entries());
    observe(sim, site, 6);
    // Exact six-day boundary, authoritative registry and actual refunds.
    expect(exists(sim, site), 'impossible named work must not renew expiry').toBe(false);
    expect(sim.bandSystem['siteProgress'].has(site.id)).toBe(false);
    const returned: Record<string, number> = {};
    for (const pile of sim.piles.filter(p => !previousIds.has(p.id))) {
      expect(sim.pilesById.get(pile.id)).toBe(pile);
      for (const [id, count] of pile.contents.entries()) returned[id] = (returned[id] ?? 0) + count;
    }
    expect(returned).toEqual(delivered);
  });

  it('renews a viable named gather with positive fractional item room', () => {
    const { sim, player, sponsor, site } = fixture();
    stop(player);
    stop(sponsor);
    sponsor.age = 25 * sponsor.daysPerYear;
    emptyPack(sponsor);
    const source = sim.nodes.find(n => n.itemId === 'sticks' && !n.depleted)!;
    expect(source).toBeDefined();
    const cap = itemCapacityFor(sponsor, sim.config.carry, 'sticks');
    expect(cap).toBeGreaterThanOrEqual(1);
    expect(cap).toBeLessThanOrEqual(sponsor.carryCapacity);
    sponsor.inventory.add('sticks', cap - 0.5);
    expect(canTake(sponsor, sim.config.carry, 'sticks', 0.5)).toBe(true);
    sponsor.action = 'gather';
    sponsor.targetBuildingId = site.id;
    sponsor.targetNodeId = source.id;
    sponsor.targetX = source.x;
    sponsor.targetY = source.y;
    observe(sim, site, 0);
    observe(sim, site, 3);
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
  });

  it.each([true, false])('requires real excavation tool (%s)', hasTool => {
    const { sim, player, sponsor, site } = fixture('storage_pit');
    stop(player);
    stop(sponsor);
    sponsor.age = 25 * sponsor.daysPerYear;
    emptyPack(sponsor);
    expect(site.earth).not.toBeNull();
    expect(site.earthDone).toBe(false);
    if (hasTool) sponsor.inventory.add('sticks', 1);
    sponsor.action = 'dig';
    sponsor.targetBuildingId = site.id;
    sponsor.targetX = site.centerX;
    sponsor.targetY = site.centerY;
    observe(sim, site, 0);
    observe(sim, site, 3);
    observe(sim, site, 6);
    expect(exists(sim, site), 'real excavation tool is required for protection').toBe(hasTool);
    expect(sim.bandSystem['siteProgress'].has(site.id)).toBe(hasTool);
  });

  it.each(['automatic', 'manual'] as const)('returns all delivered material after half the work (%s)', mode => {
    const { sim, player, site } = fixture();
    partial(site);
    const previousIds = new Set(sim.piles.map(p => p.id));
    if (mode === 'automatic') {
      observe(sim, site, 0);
      observe(sim, site, 3);
      expect(exists(sim, site)).toBe(true);
      observe(sim, site, 6);
    } else {
      expect(sim.cancelConstruction(player, site)).toBe(true);
    }
    const piles = recovered(sim, site, previousIds);
    const restored = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(sim))));
    expect(restored.piles.filter(p => piles.some(q => q.id === p.id))
      .map(p => [p.id, p.x, p.y, p.contents.entries()]))
      .toEqual(piles.map(p => [p.id, p.x, p.y, p.contents.entries()]));

    for (const [id, count] of player.inventory.entries()) player.inventory.remove(id, count);
    player.equipment = {};
    player.carryContainerCapacity = 0;
    player.armsTaken = 0;
    player.pregnant = false;
    player.needs.hunger = player.needs.thirst = player.needs.cold = player.needs.fatigue = 0;
    const pile = piles.find(p => p.contents.count('sticks') > 0)!;
    player.x = pile.x;
    player.y = pile.y;
    sim.peopleHash.rebuild(sim.people);
    expect(sim.takeFromPile(player, pile, 'sticks', 1)).toBe(1);
    expect(pile.contents.count('sticks')).toBe(site.def.materials.sticks! - 1);
    const replacement = sim.place(site.def.id, site.x, site.y, player.bandId, player.id)!;
    expect(replacement).not.toBeNull();
    expect(sim.order(player, 'haul', { buildingId: replacement.id })).toBe(true);
    for (let i = 0; i < 10 && replacement.delivered.count('sticks') === 0; i++) sim.step();
    expect(replacement.delivered.count('sticks')).toBe(1);
    expect(player.inventory.count('sticks')).toBe(0);
  });

  it('persists the renewed observation and retires equivalently after load', () => {
    const { sim, player, site } = fixture();
    partial(site);
    observe(sim, site, 0);
    observe(sim, site, 3);
    expect(sim.order(player, 'build', { buildingId: site.id })).toBe(true);
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    const restored = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(sim))));
    const loadedSite = restored.buildingsById.get(site.id)!;
    expect(restored.bandSystem['siteProgress'].get(site.id)).toEqual(sim.bandSystem['siteProgress'].get(site.id));
    stop(player);
    stop(restored.peopleById.get(player.id)!);
    for (const offset of [9, 12]) {
      observe(sim, site, offset);
      observe(restored, loadedSite, offset);
      expect(exists(restored, loadedSite)).toBe(exists(sim, site));
      expect(restored.piles.map(p => [p.id, p.x, p.y, p.contents.entries()]))
        .toEqual(sim.piles.map(p => [p.id, p.x, p.y, p.contents.entries()]));
    }
    expect(exists(sim, site)).toBe(false);
  });
});
