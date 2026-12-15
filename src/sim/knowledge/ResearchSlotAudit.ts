/**
 * #143: measure which ideas actually occupy the conception slots. This is
 * an aggregate of daily conception-pass snapshots, not a reconstruction of
 * every intermediate lifecycle transition. No policy, RNG or save writes.
 * Finite technology/stage keys; weak identity tracking for extant ideas.
 */
import type { Person } from '../entities/Person.ts';
import { TECH, type Tech } from './Tech.ts';
import { MAX_IDEAS, PROTOTYPE_AT, type Idea, type IdeaStage } from './Synthesis.ts';

type Prior = {
  tick: number; stage: IdeaStage; insight: number; effort: number;
  tries: number; trials: number; proof: number; failedTests: number; level: number;
  unchangedSince: number;
};
type Row = {
  tech: Tech; stage: IdeaStage; kind: 'practice' | 'device';
  samples: number; fullSamples: number; blockingSamples: number;
  ageTicksSum: number; maxAgeTicks: number;
  blockingAgeTicksSum: number; blockingMaxAgeTicks: number;
  noEffortSamples: number; blockingNoEffortSamples: number;
  readyByInsightSamples: number; blockingReadyByInsightSamples: number;
  fullInsightSamples: number; blockingFullInsightSamples: number;
  firstObservations: number; changedSamples: number; unchangedSamples: number;
  blockingFirstObservations: number; blockingChangedSamples: number; blockingUnchangedSamples: number;
  effortOnlyChangeSamples: number; blockingEffortOnlyChangeSamples: number;
  maxUnchangedObservedSpanTicks: number; blockingMaxUnchangedObservedSpanTicks: number;
};

export class ResearchSlotAudit {
  private adultDays = 0;
  private fullDays = 0;
  private blockedTargetDays = 0;
  private readonly occupancy = Array<number>(MAX_IDEAS + 2).fill(0);
  private readonly previous = new WeakMap<Idea, Prior>();
  private readonly rows = new Map<string, Row>();

  /** Observe before conception, after daily practice settling and abandonment. */
  observe(person: Person, tick: number, blocksTarget: boolean): void {
    this.adultDays++;
    const full = person.ideas.length >= MAX_IDEAS;
    this.occupancy[Math.min(person.ideas.length, MAX_IDEAS + 1)]!++;
    if (full) this.fullDays++;
    if (blocksTarget && full) this.blockedTargetDays++;
    for (const idea of person.ideas) {
      const key = idea.tech + ':' + idea.stage;
      let row = this.rows.get(key);
      if (!row) {
        row = {
          tech: idea.tech, stage: idea.stage, kind: TECH[idea.tech].kind,
          samples: 0, fullSamples: 0, blockingSamples: 0,
          ageTicksSum: 0, maxAgeTicks: 0, blockingAgeTicksSum: 0, blockingMaxAgeTicks: 0,
          noEffortSamples: 0, blockingNoEffortSamples: 0,
          readyByInsightSamples: 0, blockingReadyByInsightSamples: 0,
          fullInsightSamples: 0, blockingFullInsightSamples: 0,
          firstObservations: 0, changedSamples: 0, unchangedSamples: 0,
          blockingFirstObservations: 0, blockingChangedSamples: 0, blockingUnchangedSamples: 0,
          effortOnlyChangeSamples: 0, blockingEffortOnlyChangeSamples: 0,
          maxUnchangedObservedSpanTicks: 0, blockingMaxUnchangedObservedSpanTicks: 0,
        };
        this.rows.set(key, row);
      }
      const blocking = blocksTarget && full;
      const age = Math.max(0, tick - idea.conceivedTick);
      const ready = idea.stage === 'researching' && row.kind === 'device' && idea.insight >= PROTOTYPE_AT;
      row.samples++;
      if (full) row.fullSamples++;
      row.ageTicksSum += age;
      row.maxAgeTicks = Math.max(row.maxAgeTicks, age);
      if (idea.effort === 0) row.noEffortSamples++;
      if (ready) row.readyByInsightSamples++;
      if (idea.insight >= 1) row.fullInsightSamples++;
      if (blocking) {
        row.blockingSamples++;
        row.blockingAgeTicksSum += age;
        row.blockingMaxAgeTicks = Math.max(row.blockingMaxAgeTicks, age);
        if (idea.effort === 0) row.blockingNoEffortSamples++;
        if (ready) row.blockingReadyByInsightSamples++;
        if (idea.insight >= 1) row.blockingFullInsightSamples++;
      }
      const before = this.previous.get(idea);
      const current: Prior = {
        tick, stage: idea.stage, insight: idea.insight, effort: idea.effort,
        tries: idea.tries, trials: idea.trials, proof: idea.proof,
        failedTests: idea.failedTests, level: person.techLevel.get(idea.tech) ?? 0,
        unchangedSince: tick,
      };
      // Count changes in progress/attempt indicators separately from effort.
      // An unchanged sample pair cannot prove no action occurred in between.
      if (!before || tick <= before.tick) {
        row.firstObservations++;
        if (blocking) row.blockingFirstObservations++;
      } else if (current.stage !== before.stage || current.insight !== before.insight ||
          current.tries !== before.tries || current.trials !== before.trials ||
          current.proof !== before.proof || current.failedTests !== before.failedTests ||
          current.level !== before.level) {
        row.changedSamples++;
        if (blocking) row.blockingChangedSamples++;
      } else {
        row.unchangedSamples++;
        if (blocking) row.blockingUnchangedSamples++;
        if (current.effort !== before.effort) {
          row.effortOnlyChangeSamples++;
          if (blocking) row.blockingEffortOnlyChangeSamples++;
        }
        current.unchangedSince = before.unchangedSince;
        const span = tick - current.unchangedSince;
        row.maxUnchangedObservedSpanTicks = Math.max(row.maxUnchangedObservedSpanTicks, span);
        if (blocking) row.blockingMaxUnchangedObservedSpanTicks =
          Math.max(row.blockingMaxUnchangedObservedSpanTicks, span);
      }
      this.previous.set(idea, current);
    }
  }

  snapshot() {
    return {
      adultDays: this.adultDays, fullDays: this.fullDays, blockedTargetDays: this.blockedTargetDays,
      // Last bucket means more than MAX_IDEAS, not exactly MAX_IDEAS + 1.
      occupancy: [...this.occupancy], maxIdeas: MAX_IDEAS,
      rows: [...this.rows.values()].map(row => ({ ...row })),
    };
  }
}
