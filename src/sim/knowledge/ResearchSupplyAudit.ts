/**
 * #143: read-only local supply opportunities for ready but unbuilt devices.
 * Counts are actual decision samples and preceding observed intervals, not days
 * or unique people. Sight radius, same-region and home reach are conservative
 * spatial filters, not a path or a promise of future yield. Remembered distant
 * places, trade, crafting, hunting and reserved goods are not resolved here.
 */
import type { Person } from '../entities/Person.ts';
import type { BrainContext } from '../ai/Brain.ts';
import { anchorOf, reachOf, withinReach } from '../ai/Anchor.ts';
import { canTake, capacityFor } from '../core/Carry.ts';
import { actionEnabled } from '../core/SimulationModules.ts';
import { isBuried, SNOW_BURY_AT } from '../core/Snow.ts';
import { CUT_ABOVE } from '../core/Grass.ts';
import { canWork } from './Ore.ts';
import { mayUse, mayTakeFromPile } from '../social/Property.ts';
import { TECH, type Tech } from './Tech.ts';
import { PROTOTYPE_AT, type Idea } from './Synthesis.ts';

type Deficit = { item: string; units: number };
export type LocalSources = {
  node: boolean; pile: boolean; grass: boolean;
  // Own/ally storage with stock is recorded separately: presence does not
  // prove that this person is permitted to withdraw it for private research.
  store: boolean;
};
export interface SupplyProbe {
  capacityKnown: boolean;
  fits(item: string, units: number): boolean;
  fitsAll(deficits: readonly Deficit[]): boolean;
  sources(item: string): LocalSources;
  workGate: boolean;
  chosenMaterial: string | null;
}

export function localSupplyProbe(person: Person, ctx: BrainContext,
  workGate: boolean, chosenMaterial: string | null): SupplyProbe {
  const anchors = { world: ctx.world, peopleById: ctx.peopleById, buildingsById: ctx.buildingsById,
    householdsById: ctx.householdsById, homes: ctx.homes ?? new Map(), motivation: ctx.motivation };
  const anchor = anchorOf(person, anchors), reach = reachOf(person, anchors);
  const local = (x: number, y: number) =>
    Math.hypot(person.x - x, person.y - y) <= ctx.sightRadius &&
    ctx.world.sameRegion(person.x, person.y, x, y) && withinReach(anchor, reach, x, y);
  const nodes = ctx.nodeHash.queryRadius(person.x, person.y, ctx.sightRadius);
  const piles = ctx.pileHash?.queryRadius(person.x, person.y, ctx.sightRadius) ?? [];
  const stores = ctx.buildings.filter(b => b.complete && !b.ruined && b.def.storage > 0 &&
    local(b.centerX, b.centerY) && mayUse(person, b, ctx).ours);
  const cache = new Map<string, LocalSources>();
  const carry = ctx.carry;
  const fits = (item: string, units: number) => carry !== undefined && canTake(person, carry, item, units);
  return {
    capacityKnown: carry !== undefined, fits,
    fitsAll: deficits => carry !== undefined &&
      deficits.every(d => fits(d.item, d.units)) &&
      person.carrying + deficits.reduce((n, d) => n + d.units, 0) <= capacityFor(person, carry),
    workGate, chosenMaterial,
    sources(item) {
      const prior = cache.get(item);
      if (prior) return prior;
      const node = actionEnabled('gather', ctx.disabledModules) && nodes.some(n =>
        n.itemId === item && !n.depleted && canWork(person, n.kind) && local(n.x, n.y) &&
        !(n.def.groundLevel && ctx.snowBuries && isBuried(n.x, n.y, ctx.snowDepth, ctx.treeHash)));
      const pile = actionEnabled('pickup', ctx.disabledModules) && piles.some(p =>
        p.contents.count(item) > 0 && local(p.x, p.y) && mayTakeFromPile(person, p, ctx.peopleById, ctx));
      // Same nearest-grass reader as the existing building scorer. Its nearest
      // result may be outside the home reach; do not claim absence of all grass.
      const spot = item === 'thatch' && ctx.snowDepth < SNOW_BURY_AT &&
        actionEnabled('cut_grass', ctx.disabledModules)
        ? ctx.world.findTallGrass(person.x, person.y, ctx.sightRadius, CUT_ABOVE) : null;
      const grass = spot !== null && local(spot.x, spot.y);
      const store = actionEnabled('take', ctx.disabledModules) && stores.some(b => b.store.count(item) > 0);
      const result = { node, pile, grass, store };
      cache.set(item, result);
      return result;
    },
  };
}

const empty = () => ({
  readyDecisions: 0, missingDecisions: 0, capacityKnown: 0, allDeficitsFit: 0,
  anyFitsOne: 0, anyDirectSource: 0, allMissingHaveDirectSource: 0,
  anyStockedStore: 0, anyActionable: 0, workGatePassed: 0,
  actionableAndWorkGate: 0, matchingChosenMaterial: 0,
});
const emptyItem = () => ({
  missingDecisions: 0, deficitUnits: 0, capacityKnown: 0, fitsOne: 0, fitsDeficit: 0,
  node: 0, pile: 0, grass: 0, stockedStore: 0, directSource: 0,
  actionable: 0, actionableAndWorkGate: 0, matchingChosenMaterial: 0,
});
type Counts = ReturnType<typeof empty>;
type ItemCounts = ReturnType<typeof emptyItem>;
type Interval = { totals: Counts; items: Map<string, ItemCounts> };
type Blocking = { tech: Tech; windows: number; missingWindows: number;
  actionableWindows: number; noDirectSourceWindows: number; totals: Counts; items: Map<string, ItemCounts> };

function merge<T extends Record<string, number>>(target: T, delta: T): void {
  for (const key of Object.keys(delta) as (keyof T)[]) {
    target[key] = (target[key] + delta[key]) as T[keyof T];
  }
}
function itemRow(map: Map<string, ItemCounts>, item: string): ItemCounts {
  let row = map.get(item);
  if (!row) { row = emptyItem(); map.set(item, row); }
  return row;
}
function interval(): Interval { return { totals: empty(), items: new Map() }; }
function snapshotInterval(x: Interval) {
  return { totals: { ...x.totals }, items: [...x.items].map(([item, row]) => ({ item, ...row })) };
}

export class ResearchSupplyAudit {
  private readonly rows = new Map<Tech, Interval>();
  private readonly intervals = new WeakMap<Idea, Interval>();
  private readonly lastDaily = new WeakMap<Idea, number>();
  private readonly blocking = new Map<Tech, Blocking>();
  private firstBlockingSamples = 0;

  observeDecision(person: Person, makeProbe: () => SupplyProbe): void {
    let probe: SupplyProbe | undefined;
    for (const idea of person.ideas) {
      const def = TECH[idea.tech];
      if (idea.stage !== 'researching' || idea.insight < PROTOTYPE_AT || def.kind !== 'device') continue;
      let global = this.rows.get(idea.tech);
      if (!global) { global = interval(); this.rows.set(idea.tech, global); }
      let window = this.intervals.get(idea);
      if (!window) { window = interval(); this.intervals.set(idea, window); }
      const totals = empty();
      totals.readyDecisions++;
      const deficits = Object.entries(def.prototype)
        .map(([item, count]) => ({ item, units: Math.max(0, count - person.inventory.count(item)) }))
        .filter(d => d.units > 0);
      if (deficits.length) {
        totals.missingDecisions++;
        probe ??= makeProbe();
        if (probe.capacityKnown) totals.capacityKnown++;
        if (probe.fitsAll(deficits)) totals.allDeficitsFit++;
        if (probe.workGate) totals.workGatePassed++;
        let allDirect = true;
        for (const d of deficits) {
          const s = probe.sources(d.item), row = emptyItem();
          row.missingDecisions++; row.deficitUnits += d.units;
          if (probe.capacityKnown) row.capacityKnown++;
          const fits = probe.fits(d.item, 1);
          if (fits) { row.fitsOne++; totals.anyFitsOne = 1; }
          if (probe.fits(d.item, d.units)) row.fitsDeficit++;
          if (s.node) row.node++;
          if (s.pile) row.pile++;
          if (s.grass) row.grass++;
          if (s.store) { row.stockedStore++; totals.anyStockedStore = 1; }
          const direct = s.node || s.pile || s.grass;
          if (direct) { row.directSource++; totals.anyDirectSource = 1; } else allDirect = false;
          if (direct && fits) {
            row.actionable++; totals.anyActionable = 1;
            if (probe.workGate) { row.actionableAndWorkGate++; totals.actionableAndWorkGate = 1; }
          }
          if (probe.chosenMaterial === d.item) { row.matchingChosenMaterial++; totals.matchingChosenMaterial = 1; }
          merge(itemRow(global.items, d.item), row);
          merge(itemRow(window.items, d.item), row);
        }
        if (allDirect) totals.allMissingHaveDirectSource++;
      }
      merge(global.totals, totals);
      merge(window.totals, totals);
    }
  }

  observeDay(person: Person, tick: number, blocksTarget: boolean): void {
    for (const idea of person.ideas) {
      const previous = this.lastDaily.get(idea), window = this.intervals.get(idea);
      if (blocksTarget && TECH[idea.tech].kind === 'device') {
        if (previous === undefined || tick <= previous) this.firstBlockingSamples++;
        else if (window?.totals.readyDecisions) {
          let row = this.blocking.get(idea.tech);
          if (!row) {
            row = { tech: idea.tech, windows: 0, missingWindows: 0, actionableWindows: 0,
              noDirectSourceWindows: 0, ...interval() };
            this.blocking.set(idea.tech, row);
          }
          row.windows++;
          if (window.totals.missingDecisions) {
            row.missingWindows++;
            if (window.totals.anyActionable) row.actionableWindows++;
            if (!window.totals.anyDirectSource) row.noDirectSourceWindows++;
          }
          merge(row.totals, window.totals);
          for (const [item, counts] of window.items) merge(itemRow(row.items, item), counts);
        }
      }
      this.intervals.delete(idea);
      this.lastDaily.set(idea, tick);
    }
  }

  snapshot() {
    return {
      rows: [...this.rows].map(([tech, row]) => ({ tech, ...snapshotInterval(row) })),
      firstBlockingSamples: this.firstBlockingSamples,
      blockingWindows: [...this.blocking.values()].map(({ tech, windows, missingWindows, actionableWindows,
        noDirectSourceWindows, totals, items }) => ({ tech, windows, missingWindows, actionableWindows,
        noDirectSourceWindows, ...snapshotInterval({ totals, items }) })),
    };
  }
}
