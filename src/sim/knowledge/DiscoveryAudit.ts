/**
 * Opt-in, bounded discovery funnel for one technology. This is diagnostic
 * state, not part of Person, Simulation, saves, the decision policy or RNG.
 * The synchronous harness owns its lifetime; disabled runs do no route scan
 * beyond the original one in KnowledgeSystem/tryConceive.
 */
import type { Person } from '../entities/Person.ts';
import { TECH, prerequisitesMet, type Tech } from './Tech.ts';
import { MAX_IDEAS, sparkStatus, type Notice, type Spark } from './Synthesis.ts';
import { ResearchSlotAudit } from './ResearchSlotAudit.ts';
import { ResearchAttentionAudit } from './ResearchAttentionAudit.ts';
import { ResearchSupplyAudit } from './ResearchSupplyAudit.ts';

type Route = { tech: Tech; spark: Spark; index: number };
type Factors = { chance: number; curiosity: number; wit: number; competence: number; reflection: number };
type Gate = 'known' | 'inProgress' | 'prerequisitesMissing' | 'noRoute' | 'slotsFull' | 'eligible';

function routeStats(spark: Spark, index: number) {
  return {
    index, story: spark.story, weight: spark.weight,
    ingredients: spark.needs.map(ingredient => ({ ingredient, missingDays: 0 })),
    satisfiedDays: 0, eligibleDays: 0, slotBlockedDays: 0,
    selected: 0, conceived: 0, rejected: 0,
    selectedChanceSum: 0, curiositySum: 0, witSum: 0, competenceSum: 0, reflectionSum: 0,
  };
}

export class DiscoveryAudit {
  private adultDays = 0;
  private firstTick: number | null = null;
  private lastTick: number | null = null;
  private readonly gates: Record<Gate, number> = {
    known: 0, inProgress: 0, prerequisitesMissing: 0, noRoute: 0, slotsFull: 0, eligible: 0,
  };
  private readonly missingPrerequisites: Record<string, number>;
  private readonly routes;
  private competingDays = 0;
  private eligibleWeightShareSum = 0;
  private otherSelections = 0;
  private readonly researchSlots = new ResearchSlotAudit();
  readonly researchAttention = new ResearchAttentionAudit();
  readonly researchSupply = new ResearchSupplyAudit();

  constructor(readonly tech: Tech) {
    this.routes = TECH[tech].sparks.map(routeStats);
    this.missingPrerequisites = Object.fromEntries(TECH[tech].requires.map(id => [id, 0]));
  }

  /** Called after decay/settling/abandonment, at the actual adult conception pass. */
  observeDay(person: Person, notice: Notice, routes: readonly Route[], tick: number): void {
    this.adultDays++;
    this.firstTick ??= tick;
    this.lastTick = tick;
    const def = TECH[this.tech];
    for (const required of def.requires) {
      if (!person.knownTech.has(required)) this.missingPrerequisites[required]!++;
    }
    const available = routes.filter(route => route.tech === this.tech);
    const availableIndices = new Set(available.map(route => route.index));
    const gate: Gate = person.knownTech.has(this.tech) ? 'known' :
      person.ideaFor(this.tech) ? 'inProgress' :
      !prerequisitesMet(this.tech, person.knownTech) ? 'prerequisitesMissing' :
      available.length === 0 ? 'noRoute' :
      person.ideas.length >= MAX_IDEAS ? 'slotsFull' : 'eligible';
    this.gates[gate]++;
    this.researchSlots.observe(person, tick, gate === 'slotsFull');
    this.researchAttention.observeDay(person, tick, gate === 'slotsFull');
    this.researchSupply.observeDay(person, tick, gate === 'slotsFull');

    for (const stats of this.routes) {
      const spark = def.sparks[stats.index]!;
      const status = sparkStatus(spark, notice);
      if (status.missing.length === 0) stats.satisfiedDays++;
      for (const ingredient of stats.ingredients) {
        if (status.missing.includes(ingredient.ingredient)) ingredient.missingDays++;
      }
      if (!availableIndices.has(stats.index)) continue;
      if (gate === 'eligible') stats.eligibleDays++;
      if (gate === 'slotsFull') stats.slotBlockedDays++;
    }
    if (gate === 'eligible') {
      if (routes.some(route => route.tech !== this.tech)) this.competingDays++;
      const total = routes.reduce((sum, route) => sum + route.spark.weight, 0);
      if (total > 0) this.eligibleWeightShareSum +=
        available.reduce((sum, route) => sum + route.spark.weight, 0) / total;
    }
  }

  /** Consume the real selection and the result of its real chance draw. */
  observeSelection(routes: readonly Route[], chosen: Route, factors: Factors, conceived: boolean): void {
    if (chosen.tech !== this.tech) {
      if (routes.some(route => route.tech === this.tech)) this.otherSelections++;
      return;
    }
    const stats = this.routes[chosen.index]!;
    stats.selected++;
    if (conceived) stats.conceived++;
    else stats.rejected++;
    // RNG.chance(p) compares a [0,1) draw to p.
    stats.selectedChanceSum += Math.max(0, Math.min(1, factors.chance));
    stats.curiositySum += factors.curiosity;
    stats.witSum += factors.wit;
    stats.competenceSum += factors.competence;
    stats.reflectionSum += factors.reflection;
  }

  snapshot() {
    return {
      tech: this.tech, adultDays: this.adultDays, firstTick: this.firstTick, lastTick: this.lastTick,
      gates: { ...this.gates }, missingPrerequisites: { ...this.missingPrerequisites },
      competingDays: this.competingDays, eligibleWeightShareSum: this.eligibleWeightShareSum,
      otherSelections: this.otherSelections,
      researchSlots: this.researchSlots.snapshot(),
      researchAttention: this.researchAttention.snapshot(),
      researchSupply: this.researchSupply.snapshot(),
      routes: this.routes.map(route => ({
        ...route, ingredients: route.ingredients.map(ingredient => ({
          ...ingredient, ingredient: { ...ingredient.ingredient },
        })),
      })),
    };
  }
}

/** Only one synchronous run at a time; don't leak diagnostics into later runs. */
export let activeDiscoveryAudit: DiscoveryAudit | undefined;
export function withDiscoveryAudit<T>(tech: Tech, run: () => T) {
  if (activeDiscoveryAudit) throw Error('A discovery audit is already active');
  const audit = new DiscoveryAudit(tech);
  activeDiscoveryAudit = audit;
  try {
    const result = run();
    return { result, audit: audit.snapshot() };
  } finally {
    activeDiscoveryAudit = undefined;
  }
}
