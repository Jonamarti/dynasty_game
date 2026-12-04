/**
 * #143: observed research attention, not a new policy. Decisions are real Brain.think
 * calls, not elapsed time or inspector score reads. Execution is recorded separately
 * because an untargeted action can change its idea between scoring and work.
 */
import type { Person } from '../entities/Person.ts';
import { TECH, answerPressure, type Tech } from './Tech.ts';
import { PROTOTYPE_AT, type Idea, type IdeaStage } from './Synthesis.ts';

export interface ResearchSelection {
  idea: Idea | null;
  buildable: Idea | null;
  comfortAllowed: boolean;
  partnerFound: boolean;
  rawResearch: boolean;
  rawPrototype: boolean;
}
type Score = { id: string; score: number };
type Row = {
  tech: Tech; stage: IdeaStage; samples: number; workable: number;
  selected: number; lostTie: number; lostPressure: number;
  comfortBlocked: number; comfortAllowed: number; partnerFound: number;
  rawOffered: number; finalOffered: number; allowedOffered: number; decisionOffered: number;
  chosen: number; otherChosen: number; otherHigherScore: number;
  readyByInsight: number; materialsReady: number; prototypeSelected: number;
  prototypeRawOffered: number; prototypeFinalOffered: number; prototypeChosen: number;
  viableHiddenByFirst: number;
  ponderTicks: number; discussTicks: number; successfulRolls: number; failedRolls: number;
};
const isResearch = (id: string | null) => id === 'ponder' || id === 'discuss';

export class ResearchAttentionAudit {
  private decisions = 0;
  private readonly rows = new Map<string, Row>();
  private readonly ends = new Map<string, number>();
  private row(idea: Idea): Row {
    const key = idea.tech + ':' + idea.stage;
    let row = this.rows.get(key);
    if (!row) {
      row = { tech: idea.tech, stage: idea.stage, samples: 0, workable: 0,
        selected: 0, lostTie: 0, lostPressure: 0, comfortBlocked: 0,
        comfortAllowed: 0, partnerFound: 0, rawOffered: 0, finalOffered: 0,
        allowedOffered: 0, decisionOffered: 0, chosen: 0, otherChosen: 0,
        otherHigherScore: 0, readyByInsight: 0, materialsReady: 0,
        prototypeSelected: 0, prototypeRawOffered: 0, prototypeFinalOffered: 0,
        prototypeChosen: 0, viableHiddenByFirst: 0,
        ponderTicks: 0, discussTicks: 0, successfulRolls: 0, failedRolls: 0 };
      this.rows.set(key, row);
    }
    return row;
  }

  observeDecision(person: Person, selection: ResearchSelection, scores: readonly Score[],
    allowed: readonly Score[], decisionPool: readonly Score[], chosen: string | null): void {
    this.decisions++;
    const selected = selection.idea;
    const selectedPressure = selected ? answerPressure(person, selected.tech) : 0;
    const finalOffered = scores.some(row => isResearch(row.id));
    const allowedOffered = allowed.some(row => isResearch(row.id));
    const eligible = decisionPool.filter(row => isResearch(row.id));
    const bestResearchScore = Math.max(0, ...eligible.map(row => row.score));
    const chosenScore = decisionPool.find(row => row.id === chosen)?.score ?? 0;
    const materialsReady = (idea: Idea) => Object.entries(TECH[idea.tech].prototype)
      .every(([item, count]) => person.inventory.count(item) >= count);
    const first = selection.buildable;
    const firstReady = first !== null && materialsReady(first);
    for (const idea of person.ideas) {
      const row = this.row(idea);
      row.samples++;
      if (idea.stage !== 'prototyped' && idea.insight < 1) {
        row.workable++;
        if (idea === selected) {
          row.selected++;
          if (selection.comfortAllowed) row.comfortAllowed++;
          else row.comfortBlocked++;
          if (selection.partnerFound) row.partnerFound++;
          if (selection.rawResearch) row.rawOffered++;
          if (finalOffered) row.finalOffered++;
          if (allowedOffered) row.allowedOffered++;
          if (eligible.length) row.decisionOffered++;
          if (isResearch(chosen)) row.chosen++;
          else if (chosen !== null && eligible.length) {
            row.otherChosen++;
            if (chosenScore > bestResearchScore) row.otherHigherScore++;
          }
        } else if (selected) {
          if (selectedPressure === answerPressure(person, idea.tech)) row.lostTie++;
          else if (selectedPressure > answerPressure(person, idea.tech)) row.lostPressure++;
        }
      }
      if (idea.stage !== 'researching' || idea.insight < PROTOTYPE_AT ||
          TECH[idea.tech].kind !== 'device') continue;
      row.readyByInsight++;
      const ready = materialsReady(idea);
      if (ready) row.materialsReady++;
      if (idea === first) {
        row.prototypeSelected++;
        if (selection.rawPrototype) row.prototypeRawOffered++;
        if (scores.some(score => score.id === 'prototype')) row.prototypeFinalOffered++;
        if (chosen === 'prototype') row.prototypeChosen++;
      } else if (ready && first !== null && !firstReady) row.viableHiddenByFirst++;
    }
  }

  recordEffort(idea: Idea, verb: 'ponder' | 'discuss'): void {
    const row = this.row(idea);
    if (verb === 'ponder') row.ponderTicks++;
    else row.discussTicks++;
  }
  recordRoll(idea: Idea, success: boolean): void {
    const row = this.row(idea);
    if (success) row.successfulRolls++;
    else row.failedRolls++;
  }
  /** End reasons are action-level: no claim about which idea was being worked. */
  recordEnd(verb: string, outcome: 'refusal' | 'interruption' | 'no_insight', reason: string): void {
    if (!isResearch(verb) && verb !== 'prototype') return;
    let key = verb + ':' + outcome + ':' + reason;
    if (!this.ends.has(key) && this.ends.size >= 128) key = 'other';
    this.ends.set(key, (this.ends.get(key) ?? 0) + 1);
  }
  snapshot() {
    return { decisions: this.decisions, rows: [...this.rows.values()].map(row => ({ ...row })),
      ends: Object.fromEntries(this.ends) };
  }
}
