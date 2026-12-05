import { describe, expect, it, vi } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import type { Person } from '../entities/Person.ts';

function camp() {
  const sim = new Simulation({ seed: 'm16-161-care-rations',
    world: { width: 48, height: 48, berryBushes: 80, predators: 0 },
    population: { bands: 1, peoplePerBand: 5 },
    needs: { hungerRate: 0, thirstRate: 0, fatigueRate: 0, coldRate: 0, spoilRate: 0 } });
  const [donor, recipient] = sim.people;
  for (const p of sim.people) {
    for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
    p.x = donor!.x; p.y = donor!.y; p.bandId = donor!.bandId;
    p.age = 25 * p.daysPerYear; p.householdId = null; p.childIds = [];
    p.motherId = p.fatherId = p.spouseId = null;
    p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = 0;
    p.knownTech.delete('plant_lore');
    p.clearTarget(); p.clearOrder(); p.action = 'idle'; p.actionTimer = 0;
    p.socialCooldownUntil = 0;
  }
  const actor = donor!, child = recipient!;
  actor.childIds = [child.id]; child.motherId = actor.id;
  child.age = 3 * child.daysPerYear; child.needs.hunger = 60;
  return { sim, donor: actor, child };
}

// Capture the real score table and callbacks of the first think of this
// person. Other NPCs do not set up actions while establishing the fixture.
function observe(sim: Simulation, donor: Person) {
  const brain = (sim as unknown as { brain: Brain }).brain;
  let result: ReturnType<Brain['score']> | undefined;
  let dependent = -1;
  const spy = vi.spyOn(brain, 'think').mockImplementation((p: Person, ctx: BrainContext) => {
    if (p === donor && !result) {
      dependent = ctx.dependentHunger(p);
      result = brain.score(p, ctx);
    }
    return null;
  });
  try {
    for (let i = 0; i < 80 && !result; i++) sim.step();
  } finally { spy.mockRestore(); }
  if (!result) throw Error('donor did not think');
  return { result, dependent };
}
const careRows = (r: ReturnType<Brain['score']>) =>
  r.scores.filter(row => row.id === 'feed' || row.id === 'give' || row.id === 'bring_food');

function remembered(sim: Simulation, donor: Person, other: Person) {
  donor.childIds = []; other.motherId = null;
  other.age = 25 * other.daysPerYear; other.needs.hunger = 80;
  donor.spouseId = other.id; other.spouseId = donor.id;
  other.x = donor.x < 24 ? 46 : 1;
  other.y = donor.y < 24 ? 46 : 1;
  donor.starvingSeen = { id: other.id, x: other.x, y: other.y, hunger: 80, tick: sim.time.tick };
}

function executor() {
  const f = camp();
  const stopped = vi.fn();
  const ctx = { motivation: f.sim.config.motivation, onStopped: stopped } as unknown as ActionContext;
  const actions = new ActionSystem() as unknown as {
    doBringFood(p: Person, ctx: ActionContext): void;
    doGive(p: Person, ctx: ActionContext): void;
    travel(...args: unknown[]): boolean;
    approach(...args: unknown[]): Person | null;
    interruption(...args: unknown[]): string | null;
  };
  const travel = vi.spyOn(actions, 'travel').mockReturnValue(false);
  const approach = vi.spyOn(actions, 'approach').mockReturnValue(null);
  vi.spyOn(actions, 'interruption').mockReturnValue(null);
  return { ...f, actions, ctx, stopped, travel, approach };
}

describe('M16 #161: care routes require a ration the donor can offer', () => {
  it('does not score feeding a weaned child from a known poisonous-only pack', () => {
    const { sim, donor, child } = camp();
    donor.knownTech.add('plant_lore'); donor.inventory.add('toxic_berries', 3);
    const { result, dependent } = observe(sim, donor);
    expect(careRows(result)).toHaveLength(0);
    expect(dependent).toBeGreaterThanOrEqual(60);
    expect(donor.inventory.count('toxic_berries')).toBe(3);
    expect(child.needs.hunger).toBeGreaterThanOrEqual(60);
  });

  it('keeps parental care with a fractional acceptable ration and poisonous stock', () => {
    const { sim, donor } = camp();
    donor.knownTech.add('plant_lore'); donor.inventory.add('toxic_berries', 3);
    donor.inventory.add('berries', 0.25);
    const { result } = observe(sim, donor);
    expect(result.scores.some(r => r.id === 'feed')).toBe(true);
    expect(donor.inventory.count('berries')).toBe(0.25);
  });

  it('does not anticipate the private knowledge of the recipient', () => {
    const { sim, donor, child } = camp();
    child.knownTech.add('plant_lore'); donor.inventory.add('toxic_berries', 3);
    const { result } = observe(sim, donor);
    expect(result.scores.some(r => r.id === 'feed')).toBe(true);
    expect(donor.knownTech.has('plant_lore')).toBe(false);
  });

  it('keeps a remembered starving spouse a fetching motive rather than a false return trip', () => {
    const { sim, donor, child } = camp();
    remembered(sim, donor, child);
    donor.knownTech.add('plant_lore'); donor.inventory.add('toxic_berries', 3);
    const { result, dependent } = observe(sim, donor);
    expect(result.scores.some(r => r.id === 'bring_food')).toBe(false);
    expect(dependent).toBeGreaterThanOrEqual(80);
  });

  it('still offers the return trip with an acceptable ration', () => {
    const { sim, donor, child } = camp();
    remembered(sim, donor, child);
    donor.knownTech.add('plant_lore'); donor.inventory.add('berries', 1);
    const { result } = observe(sim, donor);
    expect(result.scores.some(r => r.id === 'bring_food')).toBe(true);
  });

  it('stops a stale autonomous return trip before travel when a ration becomes unacceptable', () => {
    const f = executor();
    f.donor.inventory.add('toxic_berries', 2); f.donor.knownTech.add('plant_lore');
    f.donor.action = 'bring_food'; f.donor.targetX = f.donor.x + 2; f.donor.targetY = f.donor.y;
    f.donor.commitment = { action:'bring_food', drive:null, baselinePressure:0.64, goal:'fixture' };
    f.actions.doBringFood(f.donor, f.ctx);
    expect(f.travel).not.toHaveBeenCalled();
    expect(f.donor.action).toBe('idle');
    expect(f.donor.commitment).toBeNull();
    expect(f.stopped).toHaveBeenCalledWith(f.donor, 'bring_food', 'nothing_to_give');
    expect(f.donor.inventory.count('toxic_berries')).toBe(2);
  });

  it('stops a stale autonomous generic food offer before approach and work', () => {
    const f = executor();
    f.donor.inventory.add('toxic_berries', 2); f.donor.knownTech.add('plant_lore');
    f.donor.action = 'give'; f.donor.targetPersonId = f.child.id;
    f.actions.doGive(f.donor, f.ctx);
    expect(f.approach).not.toHaveBeenCalled();
    expect(f.donor.action).toBe('idle');
    expect(f.stopped).toHaveBeenCalledWith(f.donor, 'give', 'nothing_to_give');
    expect(f.donor.inventory.count('toxic_berries')).toBe(2);
  });

  it('does not intercept a named non-food gift before approach', () => {
    const f = executor();
    f.donor.inventory.add('sticks', 1);
    f.donor.action = 'give'; f.donor.targetPersonId = f.child.id; f.donor.targetItemId = 'sticks';
    f.actions.doGive(f.donor, f.ctx);
    expect(f.approach).toHaveBeenCalledTimes(1);
    expect(f.donor.action).toBe('give');
    expect(f.donor.inventory.count('sticks')).toBe(1);
  });
});
