/** #156: one bounded raw-material errand for the existing selected device.
 * No acquisition, new knowledge, world scan, random draw or persistent plan.
 * The caller supplies the visible/reachable source lookup and work gate.
 */
import type { Person } from '../entities/Person.ts';
import type { ResourceNode } from '../entities/ResourceNode.ts';
import type { CarryConfig } from '../core/Config.ts';
import { canTake, capacityFor } from '../core/Carry.ts';
import { ITEMS } from '../entities/Item.ts';
import { TECH, type Tech } from './Tech.ts';
import { canWork } from './Ore.ts';
import { PROTOTYPE_AT, type Idea } from './Synthesis.ts';

export interface ResearchGatherPlan {
  tech: Tech; item: string; required: number; deficit: number;
  node: ResourceNode; score: number;
}

export function planResearchGather(person: Person, idea: Idea, carry: CarryConfig,
  comfort: number,
  findSource: (item: string, accept: (node: ResourceNode) => boolean) => ResourceNode | null,
  proximity: (node: ResourceNode) => number): ResearchGatherPlan | null {
  const def = TECH[idea.tech];
  if (idea.stage !== 'researching' || idea.insight < PROTOTYPE_AT ||
      def.kind !== 'device' || comfort <= 0.45) return null;
  const deficits = Object.entries(def.prototype).map(([item, required]) =>
    ({ item, required, deficit: Math.max(0, required - person.inventory.count(item)) }))
    .filter(row => row.deficit > 0);
  // Conservative first experiment: do not start a shopping chain that cannot
  // fit as a whole in the current load. Future unloading/storage is separate.
  if (!deficits.length ||
      person.carrying + deficits.reduce((sum, d) => sum + d.deficit, 0) > capacityFor(person, carry) ||
      deficits.some(d => !canTake(person, carry, d.item, d.deficit))) return null;

  // A preparatory trip should be worth less than making a device immediately.
  // This half-weight and the comfort taper are experiment parameters, not
  // calibrated defaults or a bonus to discovery.
  const value = 0.6 * (0.4 + person.skillFactor(def.skill)) * 0.5 *
    Math.min(1, (comfort - 0.45) * 2);
  let best: ResearchGatherPlan | null = null;
  for (const d of deficits) {
    // Limit this experiment to existing non-food raw-node gathering. Food,
    // processed goods, stockpiles, grass cutting and trade need their own
    // acquisition and entitlement rules.
    if (!ITEMS[d.item] || (ITEMS[d.item]!.nutrition ?? 0) > 0) continue;
    const accept = (node: ResourceNode) => node.itemId === d.item &&
      !node.depleted && canWork(person, node.kind);
    const node = findSource(d.item, accept);
    if (!node || !accept(node)) continue;
    const score = value * proximity(node);
    if (score > 0 && (!best || score > best.score)) {
      best = { tech: idea.tech, ...d, node, score };
    }
  }
  return best;
}
