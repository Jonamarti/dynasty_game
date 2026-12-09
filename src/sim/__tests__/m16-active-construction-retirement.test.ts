import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { RNG } from '../core/RNG.ts';
import type { Building } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import { planBuildings } from '../systems/BandConstructionPlanner.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

function fixture() {
  const sim = new Simulation({
    seed: 'm16-player-sites-not-dropped',
    world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 0, predators: 0 },
    population: { bands: 1, peoplePerBand: 6 },
  });
  const player = sim.possess(sim.livingPeople().find(p => !p.isChild)!);
  const sponsor = sim.livingPeople().find(p => p.id !== player.id && p.bandId === player.bandId)!;
  let site: Building | null = null;
  for (let y = 3; y < 44 && !site; y += 2) {
    for (let x = 3; x < 44 && !site; x += 2) {
      site = sim.place('windbreak', x, y, player.bandId, sponsor.id);
    }
  }
  if (!site) throw new Error('No valid construction footprint');
  expect(site.playerPlaced).toBe(false);
  return { sim, player, sponsor, site };
}

/** Exercise the real planner and removal path, with no independent survival,
 * new-site proposals, rival actions or daily world drift in the fixture.
 * Offsets are measured in days since the fixture started, at the planner's
 * usual three-day cadence. Use the actual persisted observation ledger.
 */
function observe(sim: Simulation, site: Building, offset: number) {
  sim.time.tick = offset * sim.config.time.ticksPerDay;
  const band = sim.bands.find(b => b.id === site.ownerBandId)!;
  const ctx = {
    buildings: sim.buildings.filter(b => b.id === site.id),
    rng: new RNG(1),
    place: () => null,
    personById: (id: number) => sim.peopleById.get(id),
    day: sim.time.day,
    tick: sim.time.tick,
    abandonSite: (b: Building) => sim['abandonSite'](b),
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

describe('M16 #187: a crew must not lose the site it is working on', () => {
  it('keeps an NPC-origin site with a live player work order and restarts its stale clock', () => {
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

  it('keeps a targeted gathering trip and then another worker delivering to the same site', () => {
    const { sim, player, sponsor, site } = fixture();
    const source = sim.nodes.find(n => n.itemId === 'sticks' && !n.depleted)!;
    expect(source).toBeDefined();
    observe(sim, site, 0);
    observe(sim, site, 3);
    // Exact action/target contract of Brain.setup(gather_for_site).
    sponsor.clearTarget();
    sponsor.clearOrder();
    sponsor.action = 'gather';
    sponsor.targetBuildingId = site.id;
    sponsor.targetNodeId = source.id;
    sponsor.targetX = source.x;
    sponsor.targetY = source.y;
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    stop(sponsor);
    expect(sim.order(player, 'haul', { buildingId: site.id })).toBe(true);
    observe(sim, site, 9);
    expect(exists(sim, site)).toBe(true);
    stop(player);
    observe(sim, site, 12);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 15);
    expect(exists(sim, site)).toBe(false);
  });

  it.each(['pickup', 'chop', 'cut_grass'] as const)('keeps only a named site during %s', action => {
    const { sim, sponsor, site } = fixture();
    observe(sim, site, 0);
    observe(sim, site, 3);
    sponsor.clearTarget();
    sponsor.clearOrder();
    sponsor.action = action;
    sponsor.targetBuildingId = site.id;
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    // The same verb without the site purpose must no longer renew its clock.
    sponsor.targetBuildingId = null;
    observe(sim, site, 9);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 12);
    expect(exists(sim, site)).toBe(false);
  });

  it('keeps a genuinely interrupted order until its resumption window is over', () => {
    const { sim, player, site } = fixture();
    partial(site);
    observe(sim, site, 0);
    observe(sim, site, 3);
    expect(sim.order(player, 'build', { buildingId: site.id })).toBe(true);
    sim['noteStop'](player, 'build', 'thirsty');
    player.clearTarget();
    player.clearOrder();
    player.action = 'idle';
    expect(player.resume?.buildingId).toBe(site.id);
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 9);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 12);
    expect(player.resume!.expiresAt).toBeLessThan(sim.time.tick);
    expect(exists(sim, site)).toBe(true);
    observe(sim, site, 15);
    expect(exists(sim, site)).toBe(false);
  });

  it('does not renew the clock for a historical backer or a different action targeting the site', () => {
    const { sim, player, sponsor, site } = fixture();
    site.backers.push(player.id);
    observe(sim, site, 0);
    observe(sim, site, 3);
    player.action = 'rest';
    player.targetBuildingId = site.id;
    stop(sponsor);
    observe(sim, site, 6);
    expect(exists(sim, site)).toBe(false);
  });

  it('does not renew the clock for a work action targeting a different building', () => {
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

    // A real pickup transaction followed by a real haul to the same footprint.
    // Use one unit so this tests reuse independently of the carrying budget.
    for (const [id, count] of player.inventory.entries()) player.inventory.remove(id, count);
    player.equipment = {};
    player.carryContainerCapacity = 0;
    player.armsTaken = 0;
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

  it('persists the renewed stale clock and advances equivalently after load', () => {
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
