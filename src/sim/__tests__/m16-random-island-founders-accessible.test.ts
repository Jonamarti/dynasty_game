import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { configFor } from '../core/Difficulty.ts';
import { isFoodKind } from '../entities/ResourceNode.ts';
import { World } from '../core/World.ts';
import { WorldState } from '../world/WorldState.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

// Independent dry-land flood fill; World.sameRegion includes shallow water
// and would let the very defect this test guards through.
function dryReachable(world: World, x: number, y: number): Map<number, number> {
  const dry = (tx: number, ty: number) => world.inBounds(tx, ty) &&
    world.isWalkable(tx, ty) && !world.isWater(tx, ty);
  const seen = new Map<number, number>();
  if (!dry(x, y)) return seen;
  const start = world.index(x, y);
  const queue = [start];
  seen.set(start, 0);
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head]!, ax = at % world.width, ay = Math.floor(at / world.width);
    for (const [tx, ty] of [[ax + 1, ay], [ax - 1, ay], [ax, ay + 1], [ax, ay - 1]] as const) {
      if (!dry(tx, ty)) continue;
      const next = world.index(tx, ty);
      if (seen.has(next)) continue;
      seen.set(next, seen.get(at)! + 1);
      queue.push(next);
    }
  }
  return seen;
}

function checkFounders(sim: Simulation, expectedBands: number, expectedPeople: number): void {
  const bands = sim.bands.filter(band => !band.outcast);
  expect(bands).toHaveLength(expectedBands);
  for (const band of bands) {
    const reached = dryReachable(sim.world, band.homeX, band.homeY);
    const members = sim.people.filter(person => person.bandId === band.id);
    // The existing founding contract permits an overshoot of one person.
    expect(members.length).toBeGreaterThanOrEqual(expectedPeople);
    expect(members.length).toBeLessThanOrEqual(expectedPeople + 1);
    expect(reached.size).toBeGreaterThanOrEqual(members.length);
    for (const person of members) {
      expect(sim.world.inBounds(person.x, person.y), person.name).toBe(true);
      expect(reached.has(sim.world.index(person.x, person.y)), person.name).toBe(true);
    }
    // Connectivity to a drinking shore is a physical requirement. Twenty
    // dry-path steps is a preference when repairing a camp, not the legacy
    // square-radius water test or a universal maximum walking distance.
    expect([...reached.keys()].some(i =>
      sim.world.isFreshShore(i % sim.world.width, Math.floor(i / sim.world.width))), 'no dry route to potable shore').toBe(true);
    for (const site of sim.buildings.filter(building => building.ownerBandId === band.id)) {
      for (let dy = 0; dy < site.def.height; dy++) {
        for (let dx = 0; dx < site.def.width; dx++) {
          expect(sim.world.inBounds(site.x + dx, site.y + dy), site.def.id).toBe(true);
          expect(reached.has(sim.world.index(site.x + dx, site.y + dy)), site.def.id).toBe(true);
        }
      }
    }
  }
}

const checkpoint = (sim: Simulation) => JSON.parse(JSON.stringify(toCheckpointRecord(sim)));
describe('m16-random-island-founders-accessible', () => {
  // Fixed beforehand, not selected for favourable results. Each seed is a
  // separate test so failures identify the exact replayable world.
  it.each(Array.from({ length: 100 }, (_, i) => i + 1))('seed %i starts every band together on dry land', seed => {
    const sim = new Simulation({ seed, world: { width: 128, height: 128 }, population: { bands: 3, peoplePerBand: 10 } });
    checkFounders(sim, 3, 10);
  });

  it('preserves all three original physically sound camps on pinned string seed 1', () => {
    // Measured on 54a34ec, diagnostic run 48401542489. In particular the
    // second camp had 225 nearby dry tiles and a 23-step dry route to water.
    // The pinned full checkpoint remains an independent stronger guard.
    const sim = new Simulation({ seed: '1' });
    checkFounders(sim, 3, 10);
    expect(sim.bands.filter(b => !b.outcast).map(b => [b.homeX, b.homeY]))
      .toEqual([[88, 46], [92, 57], [99, 105]]);
  });


  it('repairs the adjacent wet camp in millers without rerolling valid sites or the founding roster', () => {
    // Measured on 54a34ec in diagnostic run 48408517365. The original
    // camp (45,107) was not dry. A one-tile correction must not cause
    // unnecessary changes to the random building proposal stream.
    const sim = new Simulation({
      seed: 'quern', time: { startDay: 10 },
      population: { bands: 2, peoplePerBand: 8, startingTech: ['stoneworking', 'grinding', 'cordage'] },
    });
    checkFounders(sim, 2, 8);
    const band = sim.bands.find(b => b.id === 1)!;
    expect([band.homeX, band.homeY]).toEqual([45, 106]);
    expect(sim.people.filter(p => p.bandId === band.id).map(p => [p.id, p.name, p.sex, p.age]))
      .toEqual([[9,"Coria","male",1136.7870780057751],[10,"Ara","female",1236.9523942540877],[11,"Garok","female",86.25722877071439],[12,"Halor","male",1117.7428277061233],[13,"Velul","female",1174.4310898278752],[14,"Dunok","female",508.4698041675961],[15,"Rhaok","male",92.74762049153331],[16,"Othon","male",491.17886480452853]]);
    expect(sim.buildings.filter(b => b.ownerBandId === band.id).map(b => [b.id, b.def.id, b.x, b.y]))
      .toEqual([[4,"mud_hut",49,102],[5,"mud_hut",40,102],[6,"storage_pit",47,106]]);
  });

  it('repairs the disconnected members in generations without moving the already connected members or sites', () => {
    // Same exact baseline diagnostic. Six people required repair, not
    // an entirely new camp or a new random founding population.
    const sim = new Simulation({ seed: 'generations' });
    checkFounders(sim, 3, 10);
    const band = sim.bands.find(b => b.id === 1)!;
    expect([band.homeX, band.homeY]).toEqual([78, 118]);
    expect(sim.people.filter(p => p.bandId === band.id).map(p => [p.id, p.name, p.sex, p.age]))
      .toEqual([[11,"Ungsh","male",939.8228289583807],[12,"Esken","female",1089.562555451516],[13,"Lorra","male",43.73097451716163],[14,"Othak","male",1198.4805295013427],[15,"Ungva","female",1143.650574586594],[16,"Moran","female",332.45616850570275],[17,"Pyrra","male",437.95066834340645],[18,"Ithik","male",2036.5106881596148],[19,"Hala","male",1179.1219850251607],[20,"Garra","female",1245.587842389398]]);
    const unchanged = [[11,78,122],[12,78,119],[13,78,122],[20,78,114]];
    const ids = new Set(unchanged.map(p => p[0]));
    expect(sim.people.filter(p => ids.has(p.id)).map(p => [p.id,p.x,p.y])).toEqual(unchanged);
    expect(sim.buildings.filter(b => b.ownerBandId === band.id).map(b => [b.id, b.def.id, b.x, b.y]))
      .toEqual([[4,"mud_hut",75,117],[5,"mud_hut",74,121],[6,"storage_pit",73,114]]);
  });

  it('uses the same founding rules on the classic WorldState start and through a current-build checkpoint', () => {
    const config = { seed: 'island-founding-184', population: { bands: 3, peoplePerBand: 10 } };
    const sim = new WorldState(config).current;
    const other = new WorldState(config).current;
    checkFounders(sim, 3, 10);
    expect(checkpoint(other)).toEqual(checkpoint(sim));
    const restored = Simulation.fromCheckpointRecord(checkpoint(sim));
    for (let i = 0; i < 77; i++) {
      sim.step();
      restored.step();
      for (const person of sim.people) {
        expect(sim.world.inBounds(person.x, person.y)).toBe(true);
      }
    }
    // Swimming, gathering and travelling are legitimate after founding;
    // do not assert that every person must stay on the original component.
    expect(checkpoint(restored)).toEqual(checkpoint(sim));
  });
});

describe('M16 #184 actual UI settings bounds and resource access diagnostics', () => {
  // UI range: 64..256 tiles, 1..8 bands, 2..30 members. Fix string seeds
  // beforehand: an explicit browser URL supplies strings, unlike numeric seeds.
  const profiles = [
    { label: 'small-minimum', width: 64, bands: 1, people: 2 },
    { label: 'small-maximum', width: 64, bands: 8, people: 30 },
    { label: 'default-size-maximum', width: 128, bands: 8, people: 30 },
    { label: 'large-minimum', width: 256, bands: 1, people: 2 },
    { label: 'large-maximum', width: 256, bands: 8, people: 30 },
  ];
  const cases = profiles.flatMap(profile => ['11', '19', '40', '99'].map(seed => ({ ...profile, seed })));
  it.each(cases)('$label seed $seed: physical founding and read-only resource census', ({ label, width, bands, people, seed }) => {
    const settings = { 'world.width': width, 'population.bands': bands, 'population.peoplePerBand': people };
    const sim = new WorldState({ ...configFor('normal', settings), seed }).current;
    expect(sim.time.tick).toBe(0);
    expect([sim.world.width, sim.world.height]).toEqual([width, width]);
    const census = sim.bands.filter(b => !b.outcast).map(band => {
      const reached = dryReachable(sim.world, band.homeX, band.homeY);
      const distance = (x: number, y: number) => sim.world.inBounds(x, y)
        ? reached.get(sim.world.index(x, y)) : undefined;
      const nearest = (values: number[]) => values.length ? Math.min(...values) : null;
      const members = sim.people.filter(p => p.bandId === band.id);
      const foods = sim.nodes.filter(n => n.amount >= 1 && isFoodKind(n) && distance(n.x, n.y) !== undefined);
      const sticks = sim.nodes.filter(n => n.kind === 'sticks' && n.amount >= 1 && distance(n.x, n.y) !== undefined);
      const shore = [...reached].filter(([i]) => sim.world.isFreshShore(i % width, Math.floor(i / width)));
      return {
        id: band.id,
        home: [band.homeX, band.homeY],
        members: members.length,
        invalidMembers: members.filter(p => distance(p.x, p.y) === undefined).map(p => p.id),
        dryArea: reached.size,
        localDryArea: [...reached.keys()].filter(i => Math.abs(i % width - band.homeX) <= 7 &&
          Math.abs(Math.floor(i / width) - band.homeY) <= 7).length,
        distinctMemberTiles: new Set(members.map(p => sim.world.index(p.x, p.y))).size,
        shoreDistance: nearest(shore.map(([, d]) => d)),
        foodNodes: foods.length,
        foodUnits: foods.reduce((sum, n) => sum + n.amount, 0),
        nearestFood: nearest(foods.map(n => distance(n.x, n.y)!)),
        stickNodes: sticks.length,
        nearestSticks: nearest(sticks.map(n => distance(n.x, n.y)!)),
      };
    });
    console.log('M16_184_UI_PROFILE ' + JSON.stringify({ label, seed, width, bands, people, census }));
    // This is a geometric census, not proof of dietary safety, permission,
    // season, knowledge, available tools, or carrying capacity. No invented
    // survival threshold for intentionally crowded or food-scarce settings.
    checkFounders(sim, bands, people);
  });
});

describe('M16 #184 initial-state evidence for blocked scenario checks (read only)', () => {
  // Exact configs of the two affected named scenarios in tools/simcheck.ts.
  const cases = [
    { name: 'millers', config: { seed: 'quern', time: { startDay: 10 },
      population: { bands: 2, peoplePerBand: 8, startingTech: ['stoneworking', 'grinding', 'cordage'] } } },
    { name: 'generations', config: { seed: 'generations' } },
  ];
  it.each(cases)('prints $name founding state without changing the engine', ({ name, config }) => {
    const sim = new Simulation(config);
    const bands = sim.bands.filter(b => !b.outcast).map(band => {
      const reached = dryReachable(sim.world, band.homeX, band.homeY);
      const connected = (x: number, y: number) => sim.world.inBounds(x, y) && reached.has(sim.world.index(x, y));
      const distance = [...reached].filter(([i]) =>
        sim.world.isFreshShore(i % sim.world.width, Math.floor(i / sim.world.width))).map(([, d]) => d);
      return {
        id: band.id, name: band.name, home: [band.homeX, band.homeY],
        localDry: [...reached.keys()].filter(i =>
          Math.abs(i % sim.world.width - band.homeX) <= 7 &&
          Math.abs(Math.floor(i / sim.world.width) - band.homeY) <= 7).length,
        drySize: reached.size, shoreDistance: distance.length ? Math.min(...distance) : null,
        members: sim.people.filter(p => p.bandId === band.id).map(p =>
          ({ id: p.id, name: p.name, sex: p.sex, age: p.age, x: p.x, y: p.y, connected: connected(p.x, p.y) })),
        sites: sim.buildings.filter(s => s.ownerBandId === band.id).map(s =>
          ({ id: s.id, kind: s.def.id, x: s.x, y: s.y, connected:
            Array.from({ length: s.def.width * s.def.height }, (_, i) =>
              connected(s.x + i % s.def.width, s.y + Math.floor(i / s.def.width))).every(Boolean) })),
      };
    });
    console.log('M16_184_MATRIX_START ' + JSON.stringify({ name, seed: sim.config.seed, bands }));
    expect(sim.time.tick).toBe(0);
    expect(bands.length).toBeGreaterThan(0);
  });
});
