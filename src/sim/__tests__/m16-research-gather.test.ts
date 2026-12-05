import { describe, expect, it } from 'vitest';
import { Brain } from '../ai/Brain.ts';
import { Person } from '../entities/Person.ts';
import { ResourceNode } from '../entities/ResourceNode.ts';
import { RNG } from '../core/RNG.ts';
import { makeConfig } from '../core/Config.ts';
import { planResearchGather, type ResearchGatherPlan } from '../knowledge/ResearchGather.ts';
import type { Idea } from '../knowledge/Synthesis.ts';

function fixture() {
  const person = new Person('Researcher', 4, 4, 0, new RNG('material-gather'));
  person.age = 30 * person.daysPerYear;
  for (const [item, count] of person.inventory.entries()) person.inventory.remove(item, count);
  const design: Idea = { tech: 'firemaking', stage: 'researching', insight: 0.6,
    story: 'fixture', conceivedTick: 0, effort: 10, discussedWith: [],
    trials: 0, proof: 0, failedTests: 0, tries: 0 };
  person.ideas = [design];
  const carry = makeConfig({ carry: { legacyPack: true } }).carry;
  const sticks = new ResourceNode('sticks', 5, 4, new RNG('sticks'));
  const flint = new ResourceNode('flint', 6, 4, new RNG('flint'));
  const reeds = new ResourceNode('reeds', 7, 4, new RNG('reeds'));
  const nodes = [sticks, flint, reeds];
  const find = (item: string, accept: (node: ResourceNode) => boolean) =>
    nodes.find(node => node.itemId === item && accept(node)) ?? null;
  const near = (node: ResourceNode) => 1 / person.distanceTo(node);
  return { person, design, carry, sticks, flint, reeds, nodes, find, near };
}
describe('M16 #156 deliberate research material gathering', () => {
  it('uses the exact missing item and required total from the selected device', () => {
    const { person, design, carry, sticks, flint, find, near } = fixture();
    person.inventory.add('sticks', 1);
    expect(planResearchGather(person, design, carry, 1, find, near)).toMatchObject({
      tech: 'firemaking', item: 'sticks', required: 2, deficit: 1, node: sticks });
    person.inventory.add('sticks', 1);
    expect(planResearchGather(person, design, carry, 1, find, near)).toMatchObject({
      item: 'flint', required: 1, deficit: 1, node: flint });
    person.inventory.add('flint', 1);
    expect(planResearchGather(person, design, carry, 1, find, near)).toBeNull();
  });
  it('applies the same cost-driven policy to another technology and skips an exhausted node', () => {
    const { person, design, carry, sticks, reeds, find, near } = fixture();
    design.tech = 'basketry'; sticks.amount = 0;
    expect(planResearchGather(person, design, carry, 1, find, near)).toMatchObject({
      tech: 'basketry', item: 'thatch', required: 4, deficit: 4, node: reeds });
  });
  it('rejects concepts, practices, unready designs, depleted sources and low comfort', () => {
    const { person, design, carry, sticks, flint, find, near } = fixture();
    expect(planResearchGather(person, design, carry, 0.45, find, near)).toBeNull();
    design.insight = 0.59;
    expect(planResearchGather(person, design, carry, 1, find, near)).toBeNull();
    design.insight = 1; design.stage = 'conceived';
    expect(planResearchGather(person, design, carry, 1, find, near)).toBeNull();
    design.stage = 'researching'; design.tech = 'plant_lore';
    expect(planResearchGather(person, design, carry, 1, find, near)).toBeNull();
    design.tech = 'firemaking'; sticks.amount = 0; flint.amount = 0;
    expect(planResearchGather(person, design, carry, 1, find, near)).toBeNull();
  });
  it('rejects a pack that cannot contain the complete set of missing materials', () => {
    const { person, design, carry, find, near } = fixture();
    person.inventory.add('sticks', 1);
    person.inventory.add('wood', 1000);
    expect(planResearchGather(person, design, carry, 1, find, near)).toBeNull();
  });
  it('sets only the research gather target, leaving the ordinary site target separate', () => {
    const { person, design, carry, sticks, flint, find, near } = fixture();
    const researchGather = planResearchGather(person, design, carry, 1, find, near)!;
    const brain = new Brain() as unknown as {
      setup(p: Person, action: string, ctx: unknown, found: { matNode: ResourceNode; researchGather: ResearchGatherPlan }): void;
    };
    brain.setup(person, 'gather', {}, { matNode: flint, researchGather });
    expect(person.action).toBe('gather');
    expect(person.targetNodeId).toBe(sticks.id);
    expect(person.targetItemId).toBe('sticks');
    expect(person.targetItemCount).toBe(2);
    expect(person.targetBuildingId).toBeNull();
    person.clearTarget();
    expect(person.targetItemCount).toBeNull();
  });
  it('does not add the experiment flag to historical/default config', () => {
    expect(Object.hasOwn(makeConfig().ai, 'researchMaterialGather')).toBe(false);
    expect(makeConfig({ ai: { researchMaterialGather: true } }).ai.researchMaterialGather).toBe(true);
  });
});
