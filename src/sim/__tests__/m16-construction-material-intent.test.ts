import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { commitmentGoal } from '../ai/Commitment.ts';
import { Simulation } from '../core/Simulation.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { Tree } from '../entities/Tree.ts';

/** Capture the real decision context; isolate the opportunity being measured
 * without fabricating a score or invoking Brain.setup directly. The fixture
 * building is a scorer input; the separate retirement suite uses real sites. */
function fixture(design: 'windbreak' | 'stone_house', missing: string) {
  const sim = new Simulation({
    seed: 'larder-food-contract',
    world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 },
  });
  const person = sim.livingPeople().find(p => !p.isChild)!;
  const brain = (sim as unknown as { brain: Brain }).brain;
  const original = brain.score.bind(brain);
  let context: BrainContext | undefined;
  const spy = vi.spyOn(brain, 'score').mockImplementation((p, ctx, onResearch) => {
    if (p === person) context = ctx;
    return original(p, ctx, onResearch);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 3 && !context; i++) sim.step();
  } finally { spy.mockRestore(); }
  if (!context) throw new Error('fixture did not capture actual scorer');
  person.forgetPlans();
  person.clearTarget();
  person.action = 'idle';
  person.age = 25 * person.daysPerYear;
  person.pregnant = false;
  person.armsTaken = 0;
  person.equipment = {};
  person.carryContainerCapacity = 0;
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.needs.hunger = person.needs.thirst = person.needs.cold = person.needs.fatigue = 0;
  sim.time.tick = Math.round(sim.config.time.ticksPerDay / 2);
  sim.nodes = [];
  sim.nodesById.clear();
  sim.nodeHash.rebuild([]);
  sim.trees = [];
  sim.treesById.clear();
  sim.treeHash.rebuild([]);
  sim.piles = [];
  sim.pilesById.clear();
  sim.pileHash.rebuild([]);
  const site = new Building(BUILDINGS[design]!, Math.round(person.x), Math.round(person.y), person.bandId, sim.ids);
  site.sponsorId = person.id;
  for (const [item, amount] of Object.entries(site.def.materials)) {
    if (item !== missing) site.delivered.add(item, amount);
  }
  expect(site.stillNeeds(missing)).toBeGreaterThan(0);
  const ctx: BrainContext = { ...context, buildings: [site], sightRadius: 12, snowDepth: 0 };
  return { sim, person, brain, ctx, site };
}

function addTree(f: ReturnType<typeof fixture>) {
  const { person, sim } = f;
  const tree = new Tree('pine', person.x, person.y, 40 * person.daysPerYear, person.daysPerYear, sim.ids);
  sim.trees.push(tree);
  sim.treesById.set(tree.id, tree);
  sim.treeHash.insert(tree);
  for (const tech of ['hafting', 'stoneworking', 'carpentry', 'masonry']) person.knownTech.add(tech);
  return tree;
}

describe('M16 #187: a material errand retains only its actual construction purpose', () => {
  it('names the site on a real missing-material pickup, without replacing the pile destination', () => {
    const { sim, person, brain, ctx, site } = fixture('windbreak', 'sticks');
    sim.dropAt(person.x, person.y, 'sticks', 2);
    const pile = sim.piles.at(-1)!;
    expect(brain.think(person, ctx, new Set(['pickup']))).toBe('pickup');
    expect(person.targetItemId).toBe('sticks');
    expect(person.targetPileId).toBe(pile.id);
    expect(person.targetBuildingId).toBe(site.id);
    expect([person.targetX, person.targetY]).toEqual([pile.x, pile.y]);
  });

  it('does not attach the project to a competing food pickup', () => {
    const { sim, person, brain, ctx } = fixture('windbreak', 'sticks');
    sim.dropAt(person.x, person.y, 'sticks', 2);
    sim.dropAt(person.x, person.y, 'berries', 8);
    person.needs.hunger = 50;
    expect(brain.think(person, ctx, new Set(['pickup']))).toBe('pickup');
    expect(person.targetItemId).toBe('berries');
    expect(person.targetBuildingId).toBeNull();
  });

  it('keeps the timber site while heading to a tree, not instead of the tree', () => {
    const f = fixture('stone_house', 'wood');
    const tree = addTree(f);
    f.person.inventory.add('handaxe', 1);
    expect(f.brain.think(f.person, f.ctx, new Set(['chop']))).toBe('chop');
    expect(f.person.targetTreeId).toBe(tree.id);
    expect(f.person.targetBuildingId).toBe(f.site.id);
    expect([f.person.targetX, f.person.targetY]).toEqual([tree.x, tree.y]);
  });

  it('ties a missing felling axe to the timber job, not to an unrelated project', () => {
    const f = fixture('stone_house', 'wood');
    addTree(f);
    f.sim.dropAt(f.person.x, f.person.y, 'handaxe', 1);
    expect(f.brain.think(f.person, f.ctx, new Set(['pickup']))).toBe('pickup');
    expect(f.person.targetItemId).toBe('handaxe');
    expect(f.person.targetBuildingId).toBe(f.site.id);
    expect(f.person.targetPileId).toBe(f.sim.piles.at(-1)!.id);
  });

  it('retains the grass source and its thatch destination', () => {
    const f = fixture('windbreak', 'thatch');
    const spot = { x: Math.floor(f.person.x), y: Math.floor(f.person.y) };
    // Control the terrain opportunity only. The real scorer must choose it
    // and the real setup must retain both destination and work location.
    const grass = vi.spyOn(f.sim.world, 'findTallGrass').mockReturnValue(spot);
    try {
      expect(f.brain.think(f.person, f.ctx, new Set(['cut_grass']))).toBe('cut_grass');
      expect(f.person.targetBuildingId).toBe(f.site.id);
      expect([f.person.targetX, f.person.targetY]).toEqual([spot.x, spot.y]);
    } finally { grass.mockRestore(); }
  });

  it.each(['pickup', 'chop', 'cut_grass'] as const)('keeps the previous travel identity of %s', action => {
    const { person, site } = fixture('windbreak', 'sticks');
    person.clearTarget();
    person.action = action;
    person.targetX = 12;
    person.targetY = 13;
    if (action === 'pickup') person.targetPileId = 99;
    if (action === 'chop') person.targetTreeId = 98;
    const original = commitmentGoal(action, person);
    person.targetBuildingId = site.id;
    expect(commitmentGoal(action, person)).toBe(original);
    if (action === 'cut_grass') {
      person.targetX = 14;
      expect(commitmentGoal(action, person)).not.toBe(original);
    }
    person.clearTarget();
    expect(person.targetBuildingId).toBeNull();
  });
});
