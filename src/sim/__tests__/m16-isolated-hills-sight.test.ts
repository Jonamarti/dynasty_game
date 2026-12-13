/** #182/#200 T1: height sees further, as a supplied sighting — not as a
 * count of stranger encounters in a world run. `sightIntruders` runs on a
 * 40-tick cadence and records a stranger inside the looker's band territory
 * when within `sightOf(looker)`: base radius plus `World.sightBonusAt`.
 * The fixture searches real generated terrain for the geometry first
 * (looker tile with a sight bonus, stranger tile inside the same territory
 * at a distance the bare radius cannot cover), then steps to the next
 * sighting pass holding that geometry. The flat control uses the identical
 * distance from a tile with no bonus. Light is disabled to isolate height
 * from the light/elevation sight modifiers, as in the hydration fixture. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {DEFAULT_CONFIG} from '../core/Config.ts';
import {TERRITORY_RADIUS} from '../systems/BandTerritory.ts';
import {telemetry} from '../core/Telemetry.ts';
import type {Person} from '../entities/Person.ts';

const BASE = 12;
const SEEDS = ['m16-hills-t1', 'm16-hills-t1-b', 'm16-hills-t1-c', 'm16-hills-t1-d'] as const;

function trial(variant: 'hill' | 'flat') {
  assert(!telemetry.isEnabled());
  for (const seed of SEEDS) {
    const sim = new Simulation({seed, sightRadius: BASE,
      light: {...DEFAULT_CONFIG.light, enabled: false},
      world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
        wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
        fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
      population: {bands: 2, peoplePerBand: 2, conceptionChance: 0},
      needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
        coldRate: 0, companyRate: 0, spoilRate: 0},
      motivation: {nightSleep: false}});
    const band0 = sim.bands[0]!;
    const looker = sim.livingPeople().find(p => p.bandId === 0 && !p.isChild);
    const stranger = sim.livingPeople().find(p => p.bandId === 1 && !p.isChild);
    if (!looker || !stranger) continue;
    const home = {x: band0.homeX, y: band0.homeY};
    const inTerritory = (x: number, y: number) =>
      Math.hypot(x - home.x, y - home.y) <= TERRITORY_RADIUS - 2;

    // Best looker tile by the variant's rule, then a stranger tile whose
    // distance only the hill sight (or no sight, on flat ground) covers.
    let best: {x: number; y: number; bonus: number} | null = null;
    for (let y = 1; y < sim.world.height - 1; y++) for (let x = 1; x < sim.world.width - 1; x++) {
      if (!sim.world.isWalkable(x, y) || sim.world.isWater(x, y) || !inTerritory(x, y)) continue;
      const bonus = sim.world.sightBonusAt(x, y);
      if (variant === 'hill' ? bonus < 1 : bonus !== 0) continue;
      if (!best || bonus > best.bonus) best = {x, y, bonus};
    }
    if (!best) continue;
    const sight = BASE + best.bonus;
    let strangerTile: {x: number; y: number; d: number} | null = null;
    for (let y = 1; y < sim.world.height - 1 && !strangerTile; y++) for (let x = 1; x < sim.world.width - 1; x++) {
      if (!sim.world.isWalkable(x, y) || sim.world.isWater(x, y) || !inTerritory(x, y)) continue;
      const d = Math.hypot(x - best.x, y - best.y);
      const covered = variant === 'hill' ? d > BASE + 0.5 && d <= sight - 0.25 : d > BASE + 1 && d <= BASE + 3;
      if (covered) {
        strangerTile = {x, y, d};
        break;
      }
    }
    if (!strangerTile) continue;

    // Everyone else far away, so the only possible sighting is the fixture's.
    const corners = [{x: 2, y: 2}, {x: 61, y: 2}, {x: 2, y: 61}, {x: 61, y: 61}];
    const others = sim.livingPeople().filter(p => p !== looker && p !== stranger);
    others.forEach((p, i) => {
      const c = corners[i % corners.length]!;
      p.x = c.x;
      p.y = c.y;
    });
    for (const p of [looker, stranger]) {
      p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = p.needs.company = 0;
      p.mood.security = 100;
    }
    const lookerTile = best;
    const strangerSpot = strangerTile;
    const cornersAll = corners;
    telemetry.reset();
    telemetry.enable();
    let sighted = false;
    try {
      const startTick = sim.time.tick;
      for (let i = 0; i < 45; i++) {
        looker.x = lookerTile.x;
        looker.y = lookerTile.y;
        stranger.x = strangerSpot.x;
        stranger.y = strangerSpot.y;
        others.forEach((p, j) => {
          const c = cornersAll[j % cornersAll.length]!;
          p.x = c.x;
          p.y = c.y;
        });
        sim.step();
        const sightings = (sim as unknown as {sightings: Map<number, Map<number, unknown>>}).sightings;
        if (sightings.get(0)?.has(stranger.id)) sighted = true;
        if (sighted) break;
        void startTick;
      }
      const beyond = telemetry.snapshot()['intruder_sighted_beyond_base'] ?? 0;
      const seen = telemetry.snapshot()['intruder_sighted'] ?? 0;
      return {seed, bonus: best.bonus, sight, distance: strangerTile.d, sighted, beyond, seen,
        lookerSight: sim.sightOf(looker)};
    } finally {
      telemetry.disable();
      telemetry.reset();
    }
  }
  throw new Error('no seed supplied the required hill/flat sighting geometry');
}

describe('M16 T1 height sees further', () => {
  it('a looker on high ground sights a stranger beyond the bare radius, inside their territory', () => {
    const r = trial('hill');
    expect(r.bonus).toBeGreaterThanOrEqual(1);
    expect(r.lookerSight).toBeGreaterThan(BASE);
    expect(r.distance).toBeGreaterThan(BASE);
    expect(r.distance).toBeLessThanOrEqual(r.sight);
    expect(r.sighted).toBe(true);
    expect(r.beyond).toBeGreaterThan(0);
  });

  it('the same distance from flat ground is not sighted', () => {
    const r = trial('flat');
    expect(r.bonus).toBe(0);
    expect(r.lookerSight).toBe(BASE);
    expect(r.distance).toBeGreaterThan(BASE);
    expect(r.sighted).toBe(false);
  });
});
