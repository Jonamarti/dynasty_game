import { describe, expect, it } from 'vitest';
import { DiscoveryAudit, activeDiscoveryAudit, withDiscoveryAudit } from '../knowledge/DiscoveryAudit.ts';
import { ResearchSlotAudit } from '../knowledge/ResearchSlotAudit.ts';
import { KnowledgeSystem } from '../systems/KnowledgeSystem.ts';
import { TECH } from '../knowledge/Tech.ts';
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
