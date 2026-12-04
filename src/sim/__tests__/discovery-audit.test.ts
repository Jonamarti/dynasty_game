import { describe, expect, it } from 'vitest';
import { DiscoveryAudit, activeDiscoveryAudit, withDiscoveryAudit } from '../knowledge/DiscoveryAudit.ts';
import { ResearchSlotAudit } from '../knowledge/ResearchSlotAudit.ts';
import { ResearchAttentionAudit, type ResearchSelection } from '../knowledge/ResearchAttentionAudit.ts';
import { ResearchSupplyAudit, type SupplyProbe, type LocalSources } from '../knowledge/ResearchSupplyAudit.ts';
import { KnowledgeSystem } from '../systems/KnowledgeSystem.ts';
import { TECH, workableIdea } from '../knowledge/Tech.ts';
import { tryConceive } from '../knowledge/ResearchLifecycle.ts';
import type { Idea, Notice } from '../knowledge/Synthesis.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { makeConfig } from '../core/Config.ts';
import { Simulation } from '../core/Simulation.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

function idea(tech: Idea['tech']): Idea {
  return { tech, stage: 'conceived', insight: 0, story: 'fixture', conceivedTick: 0,
    effort: 0, discussedWith: [], trials: 0, proof: 0, failedTests: 0, tries: 0 };
}
function fixture() {
  const person = new Person('Researcher', 4, 4, 0, new RNG('audit-person'));
  person.age = 30 * person.daysPerYear;
  const notice: Notice = {
    knows: person.knownTech, holding: new Set(), lately: new Set(['talk']),
    feeling: new Set(['hunger']), wanting: new Set(), place: 'grass',
    saw: new Set(['node_empty']), season: 'summer',
  };
  const knowledge = new KnowledgeSystem();
  const config = makeConfig({ seed: 'audit' });
  const ctx = { rng: new RNG(12), tick: 100, ticksPerDay: config.time.ticksPerDay,
    knowledge: config.knowledge, onInsight: () => {} };
  return { person, notice, knowledge, ctx };
}

describe('opt-in discovery funnel (#140)', () => {
  it('distinguishes missing ingredients, two simultaneous sparks and slot saturation', () => {
    const { person, notice, knowledge } = fixture();
    const audit = new DiscoveryAudit('division_of_labour');
    const empty = { ...notice, saw: new Set<string>() };
    audit.observeDay(person, empty, knowledge.conceivable(person, empty), 1);
    audit.observeDay(person, notice, knowledge.conceivable(person, notice), 2);
    person.ideas = [idea('plant_lore'), idea('cordage')];
    audit.observeDay(person, notice, knowledge.conceivable(person, notice), 3);
    const result = audit.snapshot();
    expect(result.researchSlots).toMatchObject({ adultDays: 3, fullDays: 1, blockedTargetDays: 1, occupancy: [2, 0, 1, 0] });
    expect(result.researchSlots.rows.map(row => [row.tech, row.blockingSamples])).toEqual([['plant_lore', 1], ['cordage', 1]]);
    expect(result.gates).toEqual({ known: 0, inProgress: 0, prerequisitesMissing: 0,
      noRoute: 1, slotsFull: 1, eligible: 1 });
    expect(result.adultDays).toBe(3);
    expect(result.routes[0]).toMatchObject({ satisfiedDays: 2, eligibleDays: 1, slotBlockedDays: 1 });
    expect(result.routes[1]).toMatchObject({ satisfiedDays: 2, eligibleDays: 1, slotBlockedDays: 1 });
    expect(result.routes[0]!.ingredients[0]!.missingDays).toBe(1);
    expect(result.routes[2]!.satisfiedDays).toBe(0);
  });

  it('distinguishes prerequisite gates, an existing idea and known technology', () => {
    const { person, notice, knowledge } = fixture();
    const audit = new DiscoveryAudit('cooking');
    audit.observeDay(person, notice, knowledge.conceivable(person, notice), 1);
    for (const tech of TECH.cooking.requires) person.knownTech.add(tech);
    person.ideas = [idea('cooking')];
    audit.observeDay(person, notice, knowledge.conceivable(person, notice), 2);
    person.ideas = []; person.knownTech.add('cooking');
    audit.observeDay(person, notice, knowledge.conceivable(person, notice), 3);
    expect(audit.snapshot().gates).toMatchObject({ prerequisitesMissing: 1, inProgress: 1, known: 1 });
    for (const n of Object.values(audit.snapshot().missingPrerequisites)) expect(n).toBe(1);
  });

  it('observes the real failed and successful rolls without drawing more RNG', () => {
    for (const conceptionBase of [0, 1e6]) {
      const { person, notice, knowledge, ctx } = fixture();
      ctx.knowledge = { ...ctx.knowledge, conceptionBase };
      const routes = knowledge.conceivable(person, notice).filter(route => route.tech === 'division_of_labour');
      expect(routes).toHaveLength(2);
      const expected = RNG.fromSnapshot(ctx.rng.snapshot());
      expected.next(); expected.next();
      const { audit } = withDiscoveryAudit('division_of_labour', () => {
        tryConceive(person, ctx, () => routes);
      });
      const selected = audit.routes.find(route => route.selected === 1)!;
      expect(selected).toBeDefined();
      expect(selected.conceived).toBe(conceptionBase === 0 ? 0 : 1);
      expect(selected.rejected).toBe(conceptionBase === 0 ? 1 : 0);
      expect(selected.selectedChanceSum).toBe(conceptionBase === 0 ? 0 : 1);
      expect(ctx.rng.snapshot()).toEqual(expected.snapshot());
      expect(person.ideas).toHaveLength(conceptionBase === 0 ? 0 : 1);
    }
  });

  it('records another technology winning competition, rather than a failed target roll', () => {
    const { person, notice, knowledge } = fixture();
    const audit = new DiscoveryAudit('division_of_labour');
    const target = { tech: 'division_of_labour' as const, index: 0, spark: TECH.division_of_labour.sparks[0]! };
    const other = { tech: 'plant_lore' as const, index: 0, spark: TECH.plant_lore.sparks[0]! };
    audit.observeDay(person, notice, [...knowledge.conceivable(person, notice).filter(r => r.tech === target.tech), other], 1);
    audit.observeSelection([target, other], other, { chance: 0.1, curiosity: 1, wit: 1, competence: 1, reflection: 1 }, false);
    const result = audit.snapshot();
    expect(result.competingDays).toBe(1);
    expect(result.otherSelections).toBe(1);
    expect(result.routes.every(route => route.selected === 0 && route.rejected === 0)).toBe(true);
    expect(result.eligibleWeightShareSum).toBeGreaterThan(0);
    expect(result.eligibleWeightShareSum).toBeLessThan(1);
  });

  it('restores the disabled state on exceptions and refuses nested audits', () => {
    expect(() => withDiscoveryAudit('division_of_labour', () => {
      expect(activeDiscoveryAudit?.tech).toBe('division_of_labour');
      withDiscoveryAudit('plant_lore', () => {});
    })).toThrow('already active');
    expect(activeDiscoveryAudit).toBeUndefined();
  });

  it('runs real daily conception passes with byte-identical checkpoint data when enabled', () => {
    const config = {
      seed: 'discovery-audit-parity',
      world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4 },
      population: { bands: 1, peoplePerBand: 6 },
    };
    const run = () => {
      const sim = new Simulation(config);
      for (let i = 0; i < 1200; i++) sim.step();
      return toCheckpointRecord(sim);
    };
    const off = run();
    const { result, audit } = withDiscoveryAudit('division_of_labour', run);
    expect(audit.adultDays).toBeGreaterThan(0);
    expect(Object.values(audit.gates).reduce((a, b) => a + b, 0)).toBe(audit.adultDays);
    expect(audit.researchSlots.adultDays).toBe(audit.adultDays);
    expect(audit.researchSlots.blockedTargetDays).toBe(audit.gates.slotsFull);
    expect(audit.researchSlots.occupancy.reduce((a, b) => a + b, 0)).toBe(audit.adultDays);
    expect(result).toEqual(off);
  });
});

describe('research slot saturation (#143)', () => {
  it('distinguishes all full days from actual blocked target opportunities', () => {
    const { person } = fixture();
    const audit = new ResearchSlotAudit();
    person.ideas = [idea('plant_lore'), idea('cordage')];
    audit.observe(person, 10, false);
    audit.observe(person, 20, true);
    person.ideas.pop();
    audit.observe(person, 30, false);
    const s = audit.snapshot();
    expect(s).toMatchObject({ adultDays: 3, fullDays: 2, blockedTargetDays: 1,
      occupancy: [0, 1, 2, 0] });
    expect(s.rows.find(row => row.tech === 'plant_lore')).toMatchObject({
      samples: 3, fullSamples: 2, blockingSamples: 1,
      ageTicksSum: 60, maxAgeTicks: 30, blockingAgeTicksSum: 20,
      blockingMaxAgeTicks: 20, blockingNoEffortSamples: 1,
      firstObservations: 1, unchangedSamples: 2, blockingUnchangedSamples: 1,
      maxUnchangedObservedSpanTicks: 20, blockingMaxUnchangedObservedSpanTicks: 10,
    });
  });
  it('distinguishes effort alone, stage changes and progress at trial or refinement', () => {
    const { person } = fixture();
    const audit = new ResearchSlotAudit();
    const device = idea('cordage');
    const practice = idea('plant_lore');
    person.ideas = [device, practice];
    audit.observe(person, 10, true);
    device.effort = 3;
    audit.observe(person, 20, true);
    device.stage = 'researching'; device.insight = 0.6;
    audit.observe(person, 30, true);
    device.insight = 1;
    audit.observe(person, 40, true);
    device.stage = 'prototyped'; device.trials = 1;
    audit.observe(person, 50, true);
    device.stage = 'proven';
    audit.observe(person, 60, true);
    person.techLevel.set(device.tech, 1);
    audit.observe(person, 70, true);
    const rows = audit.snapshot().rows.filter(row => row.tech === device.tech);
    expect(rows[0]).toMatchObject({ stage: 'conceived', changedSamples: 0,
      unchangedSamples: 1, effortOnlyChangeSamples: 1, blockingEffortOnlyChangeSamples: 1 });
    expect(rows[1]).toMatchObject({ stage: 'researching', changedSamples: 2,
      readyByInsightSamples: 2, fullInsightSamples: 1, blockingReadyByInsightSamples: 2 });
    expect(rows[2]).toMatchObject({ stage: 'prototyped', changedSamples: 1 });
    expect(rows[3]).toMatchObject({ stage: 'proven', changedSamples: 2,
      unchangedSamples: 0, maxUnchangedObservedSpanTicks: 0 });
  });
  it('does not attach a prior idea lifetime to a newly conceived idea of the same technology', () => {
    const { person } = fixture();
    const audit = new ResearchSlotAudit();
    person.ideas = [idea('cordage')];
    audit.observe(person, 10, false);
    const old = audit.snapshot();
    person.ideas = [idea('cordage')];
    audit.observe(person, 20, false);
    const row = audit.snapshot().rows[0]!;
    expect(row).toMatchObject({ samples: 2, firstObservations: 2, unchangedSamples: 0,
      maxUnchangedObservedSpanTicks: 0 });
    expect(old.rows[0]!.samples).toBe(1);
  });
});

describe('research attention (#143)', () => {
  function selection(person: Person, changes: Partial<ResearchSelection> = {}): ResearchSelection {
    return { idea: workableIdea(person), buildable: null, comfortAllowed: true,
      partnerFound: false, rawResearch: true, rawPrototype: false, ...changes };
  }
  it('distinguishes lost ties and pressure from the actual selected idea', () => {
    const { person } = fixture();
    const first = idea('cordage'), second = idea('firemaking');
    person.ideas = [first, second];
    person.chronic.warmth = 0;
    const audit = new ResearchAttentionAudit();
    const scores = [{ id: 'ponder', score: 0.3 }];
    audit.observeDecision(person, selection(person), scores, scores, scores, 'ponder');
    person.chronic.warmth = 0.8;
    audit.observeDecision(person, selection(person, { comfortAllowed: false, rawResearch: false }), [], [], [], 'eat');
    const rows = audit.snapshot().rows;
    expect(rows.find(row => row.tech === 'cordage')).toMatchObject({ workable: 2, selected: 1, chosen: 1, lostPressure: 1 });
    expect(rows.find(row => row.tech === 'firemaking')).toMatchObject({ workable: 2, selected: 1, lostTie: 1, comfortBlocked: 1 });
  });
  it('separates raw offers, final filters, allowed actions, commitment and actual competition', () => {
    const { person } = fixture();
    person.ideas = [idea('cordage')];
    const audit = new ResearchAttentionAudit();
    const r = { id: 'ponder', score: 0.2 }, food = { id: 'eat', score: 0.9 };
    const sel = selection(person);
    audit.observeDecision(person, sel, [food], [food], [food], 'eat');
    audit.observeDecision(person, sel, [food, r], [food], [food], 'eat');
    audit.observeDecision(person, sel, [food, r], [food, r], [food], 'eat');
    audit.observeDecision(person, sel, [food, r], [food, r], [food, r], 'eat');
    audit.observeDecision(person, sel, [food, r], [food, r], [food, r], 'ponder');
    expect(audit.snapshot().rows[0]).toMatchObject({ selected: 5, rawOffered: 5,
      finalOffered: 4, allowedOffered: 3, decisionOffered: 2,
      otherChosen: 1, otherHigherScore: 1, chosen: 1 });
  });
  it('counts feasible prototypes hidden behind the legacy first candidate, not just insight readiness', () => {
    const { person } = fixture();
    const first = idea('firemaking'), second = idea('cordage');
    first.stage = second.stage = 'researching'; first.insight = second.insight = 0.6;
    person.ideas = [first, second];
    for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
    person.inventory.add('thatch', 3);
    const audit = new ResearchAttentionAudit();
    audit.observeDecision(person, selection(person, { buildable: first }), [], [], [], null);
    expect(audit.snapshot().rows.find(row => row.tech === 'firemaking')).toMatchObject({
      readyByInsight: 1, materialsReady: 0, prototypeSelected: 1 });
    expect(audit.snapshot().rows.find(row => row.tech === 'cordage')).toMatchObject({
      readyByInsight: 1, materialsReady: 1, viableHiddenByFirst: 1 });
  });
  it('keeps real effort and failed rolls separate from decision intentions and interruption reasons', () => {
    const { person } = fixture();
    const first = idea('cordage');
    person.ideas = [first];
    const audit = new ResearchAttentionAudit();
    audit.recordEffort(first, 'ponder'); audit.recordEffort(first, 'discuss');
    audit.recordRoll(first, false); audit.recordRoll(first, true);
    audit.recordEnd('ponder', 'no_insight', 'nothing_came_of_it');
    audit.recordEnd('discuss', 'interruption', 'hungry');
    audit.recordEnd('prototype', 'refusal', 'lack_materials');
    audit.recordEnd('eat', 'refusal', 'nothing_to_eat');
    expect(audit.snapshot()).toMatchObject({ decisions: 0,
      rows: [{ samples: 0, ponderTicks: 1, discussTicks: 1, successfulRolls: 1, failedRolls: 1 }],
      ends: { 'ponder:no_insight:nothing_came_of_it': 1, 'discuss:interruption:hungry': 1,
        'prototype:refusal:lack_materials': 1 } });
    expect(Object.keys(audit.snapshot().ends)).toHaveLength(3);
  });
});

describe('blocking attention intervals (#143)', () => {
  it('links only complete preceding intervals of the same idea to actual blocked samples', () => {
    const { person } = fixture();
    const first = idea('cordage'), second = idea('firemaking');
    person.ideas = [first, second];
    person.chronic.warmth = 0;
    const audit = new ResearchAttentionAudit();
    const sel: ResearchSelection = { idea: first, buildable: null, comfortAllowed: true,
      partnerFound: false, rawResearch: true, rawPrototype: false };
    const scores = [{ id: 'ponder', score: 0.3 }];
    audit.observeDecision(person, sel, scores, scores, scores, 'ponder');
    audit.observeDay(person, 10, true); // Partial first interval, never included.
    audit.observeDecision(person, sel, scores, scores, scores, 'ponder');
    audit.recordEffort(first, 'ponder');
    audit.observeDay(person, 20, true);
    audit.observeDay(person, 30, false); // Reset even if not blocking.
    const replacement = idea('firemaking');
    person.ideas = [first, replacement];
    audit.observeDay(person, 40, true);
    const rows = audit.snapshot().blockingWindows;
    expect(rows.find(row => row.tech === 'cordage')).toMatchObject({
      samples: 3, firstSamples: 1, observedWindows: 2, ticks: 20,
      noDecisions: 1, noEffort: 1, totals: { samples: 1, selected: 1, ponderTicks: 1 } });
    expect(rows.find(row => row.tech === 'firemaking')).toMatchObject({
      samples: 3, firstSamples: 2, observedWindows: 1, neverSelected: 1, noEffort: 1,
      totals: { samples: 1, lostTie: 1, selected: 0 } });
  });

  it('observes real decisions with extant ideas without changing a checkpoint', () => {
    const config = {
      seed: 'research-attention-parity',
      world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4 },
      population: { bands: 1, peoplePerBand: 6 },
    };
    const run = () => {
      const sim = new Simulation(config);
      for (const p of sim.people) if (!p.isChild && !p.isPlayer) p.ideas = [idea('cordage'), idea('clothing')];
      for (let i = 0; i < 1200; i++) sim.step();
      return toCheckpointRecord(sim);
    };
    const off = run();
    const { result, audit } = withDiscoveryAudit('division_of_labour', run);
    expect(audit.researchAttention.decisions).toBeGreaterThan(0);
    expect(result).toEqual(off);
    expect(audit.researchAttention.blockingWindows.reduce((sum, row) => sum + row.samples, 0))
      .toBe(audit.researchSlots.rows.reduce((sum, row) => sum + row.blockingSamples, 0));
  });
});

describe('research supply opportunities (#143)', () => {
  const noSources: LocalSources = { node: false, pile: false, grass: false, store: false };
  function supplyFixture() {
    const { person } = fixture();
    const design = idea('firemaking');
    design.stage = 'researching'; design.insight = 0.6;
    person.ideas = [design];
    person.inventory.remove('sticks', person.inventory.count('sticks'));
    person.inventory.remove('flint', person.inventory.count('flint'));
    return { person, design, audit: new ResearchSupplyAudit() };
  }
  function probe(overrides: Partial<SupplyProbe> = {}): SupplyProbe {
    return { capacityKnown: true, fits: () => true, fitsAll: () => true,
      workGate: true, chosenMaterial: null, sources: () => noSources, ...overrides };
  }
  it('distinguishes direct local sources, stocked stores, room and a matching selected errand', () => {
    const { person, audit } = supplyFixture();
    audit.observeDecision(person, () => probe({ fits: item => item === 'sticks', fitsAll: () => false,
      chosenMaterial: 'sticks', sources: item => ({ ...noSources, node: item === 'sticks', store: item === 'flint' }) }));
    const row = audit.snapshot().rows[0]!;
    expect(row.totals).toMatchObject({ readyDecisions: 1, missingDecisions: 1, allDeficitsFit: 0,
      anyDirectSource: 1, allMissingHaveDirectSource: 0, anyStockedStore: 1,
      anyActionable: 1, actionableAndWorkGate: 1, matchingChosenMaterial: 1 });
    expect(row.items.find(r => r.item === 'flint')).toMatchObject({ deficitUnits: 1, stockedStore: 1, directSource: 0, actionable: 0 });
    expect(row.items.find(r => r.item === 'sticks')).toMatchObject({ deficitUnits: 2, node: 1, actionable: 1, matchingChosenMaterial: 1 });
  });
  it('does not probe supplies when the device is ready in hand or the idea is not a ready device', () => {
    const { person, audit } = supplyFixture();
    person.inventory.add('sticks', 2); person.inventory.add('flint', 1);
    const practice = idea('plant_lore'); practice.stage = 'researching'; practice.insight = 1;
    person.ideas.push(practice);
    audit.observeDecision(person, () => { throw Error('unnecessary probe'); });
    expect(audit.snapshot().rows).toHaveLength(1);
    expect(audit.snapshot().rows[0]!.totals).toMatchObject({ readyDecisions: 1, missingDecisions: 0 });
  });
  it('does not call inaccessible or full-handed stock actionable, or claim unknown capacity is zero capacity', () => {
    const { person, audit } = supplyFixture();
    audit.observeDecision(person, () => probe({ capacityKnown: false, fits: () => false,
      fitsAll: () => false, sources: () => ({ ...noSources, pile: true }) }));
    audit.observeDecision(person, () => probe({ workGate: false, sources: () => ({ ...noSources, pile: true }) }));
    expect(audit.snapshot().rows[0]!.totals).toMatchObject({ missingDecisions: 2, capacityKnown: 1,
      anyDirectSource: 2, anyActionable: 1, actionableAndWorkGate: 0 });
  });
  it('links only the preceding complete window of the same idea to a blocking sample', () => {
    const { person, design, audit } = supplyFixture();
    const observe = () => audit.observeDecision(person, () => probe({ sources: () => ({ ...noSources, grass: true }) }));
    observe(); audit.observeDay(person, 10, true);
    observe(); audit.observeDay(person, 20, true);
    observe(); audit.observeDay(person, 30, false);
    const replacement = { ...design };
    person.ideas = [replacement]; observe(); audit.observeDay(person, 40, true);
    const s = audit.snapshot();
    expect(s.firstBlockingSamples).toBe(2);
    expect(s.blockingWindows[0]).toMatchObject({ tech: 'firemaking', windows: 1, missingWindows: 1,
      actionableWindows: 1, totals: { readyDecisions: 1, missingDecisions: 1 } });
    expect(s.rows[0]!.totals.readyDecisions).toBe(4);
  });
  it('executes the real local probe without changing the simulation checkpoint', () => {
    const config = {
      seed: 'research-supply-parity',
      world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4 },
      population: { bands: 1, peoplePerBand: 6 },
    };
    const run = () => {
      const sim = new Simulation(config);
      for (const p of sim.people) if (!p.isChild && !p.isPlayer) {
        const design = idea('firemaking'); design.stage = 'researching'; design.insight = 0.6;
        p.ideas = [design];
        p.inventory.remove('sticks', p.inventory.count('sticks'));
        p.inventory.remove('flint', p.inventory.count('flint'));
      }
      for (let i = 0; i < 1200; i++) sim.step();
      return toCheckpointRecord(sim);
    };
    const off = run();
    const { result, audit } = withDiscoveryAudit('division_of_labour', run);
    expect(audit.researchSupply.rows.reduce((n, row) => n + row.totals.missingDecisions, 0)).toBeGreaterThan(0);
    expect(result).toEqual(off);
  });
});
