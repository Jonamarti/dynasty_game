import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { SpatialHash } from '../core/SpatialHash.ts';
import { RNG } from '../core/RNG.ts';
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import type { Animal } from '../entities/Animal.ts';
import type { ItemPile } from '../entities/ItemPile.ts';
import { ResourceNode } from '../entities/ResourceNode.ts';
import type { Tree } from '../entities/Tree.ts';
import { PlaceMemory } from '../social/PlaceMemory.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

function fixture(opts: { hunger?: number; thirst?: number; pack?: string; bush?: boolean; camp?: boolean } = {}) {
  const sim = new Simulation({
    seed: 'm16-full-hands-pantry',
    world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 },
  });
  const person = sim.livingPeople().find(p => !p.isChild)!;
  const { brain, actionSystem: actions } = sim as unknown as { brain: Brain; actionSystem: ActionSystem };
  const realScore = brain.score.bind(brain), realExecute = actions.execute.bind(actions);
  let captured: BrainContext | undefined, capturedActions: ActionContext | undefined;
  const scoreSpy = vi.spyOn(brain, 'score').mockImplementation((p, ctx, onResearch) => {
    if (p === person) captured = ctx;
    return realScore(p, ctx, onResearch);
  });
  const actionSpy = vi.spyOn(actions, 'execute').mockImplementation((p, ctx) => {
    if (p === person) capturedActions = ctx;
    return realExecute(p, ctx);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 3 && (!captured || !capturedActions); i++) sim.step();
  } finally { scoreSpy.mockRestore(); actionSpy.mockRestore(); }
  if (!captured || !capturedActions) throw Error('fixture did not observe real contexts');
  person.forgetPlans(); person.clearTarget(); person.action = 'idle'; person.actionTimer = 0;
  person.isPlayer = false; person.order = null;
  person.job = null; person.householdId = null; person.spouseId = null; person.childIds = [];
  person.pregnant = false;
  person.placeMemory = new PlaceMemory(sim.world.width, sim.world.height, 48);
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.knownTech.add('plant_lore');
  person.needs.hunger = opts.hunger ?? 0; person.needs.thirst = opts.thirst ?? 0;
  person.needs.cold = person.needs.company = 0; person.needs.fatigue = 99;
  if (opts.pack) person.inventory.add(opts.pack, 2);
  const peopleById = new Map([[person.id, person]]), peopleHash = new SpatialHash<Person>();
  peopleHash.insert(person);
  const buildingsById = new Map<number, Building>(), buildingHash = new SpatialHash<Building>();
  const nodeHash = new SpatialHash<ResourceNode>(), nodesById = new Map<number, ResourceNode>();
  if (opts.bush) {
    const bush = new ResourceNode('berries', person.x, person.y, new RNG('rest-loop-bush'), sim.ids);
    bush.amount = 10;
    nodeHash.insert(bush); nodesById.set(bush.id, bush);
  }
  const shoreHash = new SpatialHash<{ x: number; y: number }>();
  const motivation = { ...captured.motivation, nightSleep: false };
  const ctx: BrainContext = { ...captured, motivation, choiceSpread: 0,
    buildings: [], buildingsById, buildingHash, peopleById, peopleHash,
    householdsById: new Map(), chiefByBand: new Map(),
    homes: opts.camp ? new Map([[person.bandId, { x: person.x, y: person.y }]]) : new Map(),
    sabotageCandidatesByBand: new Map(), nodeHash, treeHash: new SpatialHash<Tree>(),
    animalHash: new SpatialHash<Animal>(), pileHash: new SpatialHash<ItemPile>(), pilesById: new Map(),
    shoreHash, freshShoreHash: shoreHash, dependentHunger: () => 0, starvingSeen: () => null };
  const stopped = vi.fn();
  const actionCtx: ActionContext = { ...capturedActions, motivation, nodesById, buildingsById,
    buildingHash, peopleById, peopleHash, householdsById: new Map(), onStopped: stopped };
  return { person, brain, actions, ctx, actionCtx, stopped };
}

describe('M16 #180: adults do not keep choosing immediately interrupted rest over intake', () => {
  it('reproduces the hunger stop, then chooses a real scored forage target instead of another rest', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ hunger: 57.425, thirst: 36.857, bush: true });
    person.action = 'rest';
    const fatigue = person.needs.fatigue;
    actions.execute(person, actionCtx);
    expect(stopped).toHaveBeenCalledWith(person, 'rest', 'hungry');
    expect(person.action).toBe('idle');
    expect(person.needs.fatigue).toBe(fatigue);
    const raw = brain.score(person, ctx);
    expect(raw.found.foodNode).not.toBeNull();
    expect(raw.scores.find(r => r.id === 'rest')?.score ?? 0)
      .toBeGreaterThan(raw.scores.find(r => r.id === 'forage')?.score ?? 0);
    expect(raw.scores.some(r => r.id === 'forage' && r.score > 0)).toBe(true);
    for (let i = 0; i < 3; i++) {
      expect(brain.think(person, ctx, new Set(['rest', 'forage']))).toBe('forage');
      expect(person.targetNodeId).toBe(raw.found.foodNode!.id);
      person.forgetPlans(); person.clearTarget(); person.action = 'idle';
    }
    expect(brain.think(person, ctx)).not.toBe('rest');
  });

  it('executes a carried meal rather than an immediately futile rest', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ hunger: 51, pack: 'berries' });
    expect(brain.think(person, ctx, new Set(['rest', 'eat']))).toBe('eat');
    actions.execute(person, actionCtx);
    expect(person.needs.hunger).toBeLessThan(51);
    expect(person.inventory.count('berries')).toBeLessThan(2);
    expect(stopped).not.toHaveBeenCalled();
  });

  it('recognises thirst as the existing first intake interruption and permits hydrating food', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ thirst: 46, pack: 'berries' });
    person.action = 'rest'; actions.execute(person, actionCtx);
    expect(stopped).toHaveBeenCalledWith(person, 'rest', 'thirsty');
    expect(brain.think(person, ctx, new Set(['rest', 'eat']))).toBe('eat');
    actions.execute(person, actionCtx);
    expect(person.needs.thirst).toBeLessThan(46);
  });

  it('keeps rest at the exact hunger and thirst boundaries and recovers fatigue', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ hunger: 50, thirst: 45, pack: 'berries' });
    expect(brain.think(person, ctx, new Set(['rest', 'eat']))).toBe('rest');
    const before = person.needs.fatigue;
    actions.execute(person, actionCtx);
    expect(person.needs.fatigue).toBeLessThan(before);
    expect(stopped).not.toHaveBeenCalled();
  });

  it('does not remove rest when there is no scored, allowed answer to the interrupting need', () => {
    const empty = fixture({ hunger: 57 });
    expect(empty.brain.think(empty.person, empty.ctx, new Set(['rest', 'eat']))).toBe('rest');
    const forbidden = fixture({ hunger: 57, pack: 'berries' });
    expect(forbidden.brain.think(forbidden.person, forbidden.ctx, new Set(['rest']))).toBe('rest');
    const dry = fixture({ hunger: 20, thirst: 46, pack: 'hazelnut' });
    expect(dry.brain.think(dry.person, dry.ctx, new Set(['rest', 'eat']))).toBe('rest');
  });

  it('keeps player, manual order and child decisions under the existing policy', () => {
    const player = fixture({ hunger: 51, pack: 'berries' });
    player.person.isPlayer = true;
    expect(player.brain.think(player.person, player.ctx, new Set(['rest', 'eat']))).toBe('rest');
    const ordered = fixture({ hunger: 51, pack: 'berries' });
    ordered.person.order = 'rest';
    expect(ordered.brain.think(ordered.person, ordered.ctx, new Set(['rest', 'eat']))).toBe('rest');
    const child = fixture({ hunger: 51, pack: 'berries' });
    child.person.age = 10 * child.person.daysPerYear;
    expect(child.person.isChild).toBe(true);
    const raw = child.brain.score(child.person, child.ctx).scores.filter(r => r.id === 'rest' || r.id === 'eat');
    expect(child.brain.think(child.person, child.ctx, new Set(['rest', 'eat']))).toBe(raw[0]?.id);
  });
});

describe('M16 #227: sleep and rest share intake feasibility before commitment', () => {
  it('reproduces actual immediate sleep rejection and chooses real forage over both idle actions', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ hunger: 57.425, thirst: 36.857, bush: true, camp: true });
    person.action = 'sleep';
    const before = person.needs.fatigue;
    actions.execute(person, actionCtx);
    expect(stopped).toHaveBeenCalledWith(person, 'sleep', 'hungry');
    expect(person.action).toBe('idle');
    expect(person.needs.fatigue).toBe(before);
    const raw = brain.score(person, ctx);
    expect(raw.scores.some(r => r.id === 'sleep' && r.score > 0)).toBe(true);
    expect(raw.scores.some(r => r.id === 'rest' && r.score > 0)).toBe(true);
    expect(raw.found.foodNode).not.toBeNull();
    expect(brain.think(person, ctx, new Set(['rest', 'sleep', 'forage']))).toBe('forage');
    expect(person.targetNodeId).toBe(raw.found.foodNode!.id);
    person.forgetPlans(); person.clearTarget(); person.action = 'idle';
    expect(['sleep', 'rest']).not.toContain(brain.think(person, ctx));
  });

  it('a free autonomous adult eats a real carried meal instead of selecting futile sleep or rest', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ hunger: 57, pack: 'berries', camp: true });
    const raw = brain.score(person, ctx);
    expect(raw.scores.some(r => r.id === 'sleep' && r.score > 0)).toBe(true);
    expect(brain.think(person, ctx)).toBe('eat');
    actions.execute(person, actionCtx);
    expect(person.needs.hunger).toBeLessThan(57);
    expect(person.inventory.count('berries')).toBeLessThan(2);
    expect(stopped).not.toHaveBeenCalled();
  });

  it('the same thirst-first wake condition excludes both actions for hydrating carried food', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ thirst: 46, pack: 'berries', camp: true });
    person.action = 'sleep'; actions.execute(person, actionCtx);
    expect(stopped).toHaveBeenCalledWith(person, 'sleep', 'thirsty');
    expect(brain.score(person, ctx).scores.some(r => r.id === 'sleep')).toBe(true);
    expect(brain.think(person, ctx, new Set(['sleep', 'rest', 'eat']))).toBe('eat');
    actions.execute(person, actionCtx);
    expect(person.needs.thirst).toBeLessThan(46);
  });

  it('keeps real sleep at the existing exact wake boundaries and recovers fatigue', () => {
    const { person, brain, actions, ctx, actionCtx, stopped } = fixture({ hunger: 50, thirst: 45, pack: 'berries', camp: true });
    expect(brain.score(person, ctx).scores.some(r => r.id === 'sleep')).toBe(true);
    expect(brain.think(person, ctx, new Set(['sleep']))).toBe('sleep');
    const before = person.needs.fatigue;
    actions.execute(person, actionCtx);
    expect(person.needs.fatigue).toBeLessThan(before);
    expect(stopped).not.toHaveBeenCalled();
  });

  it('does not silently remove sleep when no relevant answer is allowed or when only dry food is available for thirst', () => {
    const empty = fixture({ hunger: 57, camp: true });
    // Isolate the existing sleep offer from the separate urgent-food exploration
    // policy (which otherwise removes sleep before the new feasibility filter).
    empty.ctx.needs = { ...empty.ctx.needs, workLimits: { ...empty.ctx.needs.workLimits, hunger: 60 } };
    expect(empty.brain.score(empty.person, empty.ctx).scores.some(r => r.id === 'sleep')).toBe(true);
    expect(empty.brain.think(empty.person, empty.ctx, new Set(['sleep', 'eat']))).toBe('sleep');
    const forbidden = fixture({ hunger: 57, pack: 'berries', camp: true });
    expect(forbidden.brain.think(forbidden.person, forbidden.ctx, new Set(['sleep']))).toBe('sleep');
    const dry = fixture({ thirst: 46, hunger: 20, pack: 'hazelnut', camp: true });
    expect(dry.brain.think(dry.person, dry.ctx, new Set(['sleep', 'eat']))).toBe('sleep');
  });

  it('preserves player and explicit orders when the sleep row is allowed', () => {
    const player = fixture({ hunger: 57, pack: 'berries', camp: true });
    player.person.isPlayer = true;
    const playerRaw = player.brain.score(player.person, player.ctx).scores.filter(r => r.id === 'sleep' || r.id === 'eat');
    expect(player.brain.think(player.person, player.ctx, new Set(['sleep', 'eat']))).toBe(playerRaw[0]?.id);
    const ordered = fixture({ hunger: 57, pack: 'berries', camp: true });
    ordered.person.order = 'sleep';
    const orderedRaw = ordered.brain.score(ordered.person, ordered.ctx).scores.filter(r => r.id === 'sleep' || r.id === 'eat');
    expect(ordered.brain.think(ordered.person, ordered.ctx, new Set(['sleep', 'eat']))).toBe(orderedRaw[0]?.id);
  });
});
