import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { RNG } from '../core/RNG.ts';
import { BUILDINGS, type Building } from '../entities/Building.ts';
import { ResourceNode, type ResourceKind } from '../entities/ResourceNode.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

function fixture(competing = false) {
  const sim = new Simulation({
    seed: 'orders',
    world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20,
      gameHerds: 0, predators: 0, edgeReserve: 0, edgeEntryChance: 0 },
    population: { bands: 1, peoplePerBand: 6, conceptionChance: 0 },
    needs: { hungerRate: 0, thirstRate: 0, fatigueRate: 0, coldRate: 0, circadianAmplitude: 0 },
    motivation: { nightSleep: false, urgentNursing: false, babyToHouse: false },
  });
  const player = sim.possess(sim.livingPeople().find(p => !p.isChild && !p.pregnant && p.armsTaken === 0)!);
  sim.autonomy = 'manual';
  sim.time.tick = Math.floor(sim.config.time.ticksPerDay / 2);
  const design = BUILDINGS[competing ? 'mud_hut' : 'windbreak']!;
  let site: Building | null = null;
  let other: Building | null = null;
  for (let ring = 2; ring <= 18 && !site; ring++) {
    for (let dy = -ring; dy <= ring && !site; dy++) {
      for (let dx = -ring; dx <= ring && !site; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = Math.round(player.x) + dx, y = Math.round(player.y) + dy;
        if (x < 2 || y < 2 || x + design.width + 2 >= 46 || y + design.height >= 46) continue;
        if (!sim.world.sameRegion(player.x, player.y, x, y) || !sim.canPlace(design, x, y)) continue;
        if (competing && !sim.canPlace(BUILDINGS.windbreak!, x + design.width, y)) continue;
        // Null sponsor is intentional: this is a non-player-origin project
        // without an autonomous crew competing for the prepared material.
        site = sim.place(design.id, x, y, player.bandId, null);
        if (site && competing) other = sim.place('windbreak', x + design.width, y, player.bandId, null);
      }
    }
  }
  if (!site || (competing && !other)) throw new Error('No valid construction fixture');
  expect(site.playerPlaced).toBe(false);
  for (const [id, count] of Object.entries(site.def.materials)) {
    if (id !== 'sticks') site.delivered.add(id, count);
  }
  player.forgetPlans();
  player.clearTarget();
  player.action = 'idle';
  player.x = competing ? site.x + site.def.width - 0.6 : site.centerX;
  player.y = competing ? site.y + 0.5 : site.centerY;
  player.health = 100;
  player.needs.hunger = player.needs.thirst = player.needs.cold = player.needs.fatigue = 0;
  for (const [id, count] of player.inventory.entries()) player.inventory.remove(id, count);
  player.equipment = {};
  player.carryContainerCapacity = 0;
  sim.peopleHash.rebuild(sim.people);

  function addNode(kind: ResourceKind) {
    const node = new ResourceNode(kind, Math.round(player.x), Math.round(player.y),
      new RNG('construction-resume-' + kind), sim.ids);
    node.amount = node.def.maxAmount;
    sim.nodes.push(node);
    sim.nodesById.set(node.id, node);
    sim.nodeHash.insert(node);
    return node;
  }
  const source = addNode('sticks');
  if (other) {
    other.backers.push(player.id);
    other.delivered.add('sticks', other.def.materials.sticks!);
    addNode('reeds');
    expect(player.distanceTo({x: other.centerX, y: other.centerY}))
      .toBeLessThan(player.distanceTo({x: site.centerX, y: site.centerY}));
  }
  return { sim, player, site, other, source };
}

function interruptGather(f: ReturnType<typeof fixture>, order: 'build' | 'gather') {
  const { sim, player, site, source } = f;
  expect(sim.order(player, order, order === 'build' ? { buildingId: site.id } : { nodeId: source.id })).toBe(true);
  for (let i = 0; i < 10 && player.action !== 'gather'; i++) sim.step();
  expect(player.action).toBe('gather');
  expect(player.order).toBe(order);
  if (order === 'build') expect(player.targetBuildingId).toBe(site.id);
  expect(player.targetNodeId).not.toBeNull();
  player.needs.thirst = sim.config.needs.workLimits.thirst + 20;
  // Real harvesting executor and stop path. No fabricated resume object.
  for (let i = 0; i < 40 && player.order !== null; i++) sim.step();
  expect(player.order).toBeNull();
  expect(sim.interruptions.some(e => e.personId === player.id && e.action === 'gather' && e.reason === 'thirsty')).toBe(true);
  expect(player.resume).not.toBeNull();
  expect(player.inventory.count('sticks')).toBeGreaterThan(0);
}

describe('M16 #187: the original construction order survives a material errand interruption', () => {
  it.each([false, true])('returns to the same project, delivers and builds (checkpoint=%s)', save => {
    const f = fixture();
    interruptGather(f, 'build');
    expect(f.player.resume).toMatchObject({
      action: 'build', buildingId: f.site.id, nodeId: null, itemId: null, count: null,
    });
    const sim = save
      ? Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(f.sim))))
      : f.sim;
    const player = sim.peopleById.get(f.player.id)!;
    const site = sim.buildingsById.get(f.site.id)!;
    expect(player.resume).toEqual(f.player.resume);
    const carried = player.inventory.count('sticks');
    // Stage the answered need exactly once, as in orders.test.ts. This is
    // not a claim that the autonomous water search/drinking is tested here.
    player.needs.thirst = 0;
    for (let i = 0; i < 35 && site.delivered.count('sticks') === 0; i++) sim.step();
    expect(site.delivered.count('sticks')).toBeGreaterThanOrEqual(carried);
    expect(player.order).toBe('build');
    expect(player.targetBuildingId).toBe(site.id);
    for (let i = 0; i < 200 && site.progress === 0; i++) sim.step();
    expect(site.materialsReady).toBe(true);
    expect(site.progress).toBeGreaterThan(0);
  });

  it('does not retarget an ordered material search to a closer historical project', () => {
    const { sim, player, site, other } = fixture(true);
    expect(sim.order(player, 'build', { buildingId: site.id })).toBe(true);
    for (let i = 0; i < 10 && player.action !== 'gather'; i++) sim.step();
    expect(player.action).toBe('gather');
    expect(player.order).toBe('build');
    expect(player.targetBuildingId).toBe(site.id);
    expect(player.targetItemId).toBe('sticks');
    expect(other!.delivered.count('thatch')).toBe(0);
  });

  it('does not reinterpret an ordinary explicit gather as construction', () => {
    const f = fixture();
    interruptGather(f, 'gather');
    expect(f.player.resume).toMatchObject({ action: 'gather', nodeId: f.source.id, buildingId: null });
    f.player.needs.thirst = 0;
    f.sim.step();
    expect(f.player.order).toBe('gather');
    expect(f.player.targetNodeId).toBe(f.source.id);
  });

  it('does not resurrect a cancelled project after a need is answered', () => {
    const f = fixture();
    interruptGather(f, 'build');
    expect(f.player.resume?.action).toBe('build');
    expect(f.sim.cancelConstruction(f.player, f.site)).toBe(true);
    const carried = f.player.inventory.count('sticks');
    f.player.needs.thirst = 0;
    f.sim.step();
    expect(f.player.resume).toBeNull();
    expect(f.player.order).toBeNull();
    expect(f.player.targetBuildingId).toBeNull();
    expect(f.player.inventory.count('sticks')).toBe(carried);
  });

  it('lets a new deliberate order supersede a paused construction', () => {
    const f = fixture();
    interruptGather(f, 'build');
    expect(f.player.resume?.action).toBe('build');
    expect(f.sim.order(f.player, 'gather', { nodeId: f.source.id })).toBe(true);
    expect(f.player.resume).toBeNull();
    expect(f.player.targetBuildingId).toBeNull();
    expect(f.player.order).toBe('gather');
  });
});
