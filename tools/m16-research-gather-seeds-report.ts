/** Prespecified paired seed screen. Preserve the exact historical shard prefix for each run. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { SCENARIOS, runScenario, markMatrixRun } from './simcheck.ts';
import { selectScenarios } from './scenario-selection.ts';
import { withDiscoveryAudit } from '../src/sim/knowledge/DiscoveryAudit.ts';
import { discoveryRouteEvidence } from './discovery-evidence.ts';
const arm = process.env.TRACE_ARM;
const policy = process.env.TRACE_POLICY;
const seed = process.env.TRACE_SEED;
assert(seed === 'quern' || seed === 'quern-01' || seed === 'quern-02' || seed === 'quern-03');
assert(policy === 'legacy' || policy === 'gather');
assert(arm === 'control' || arm === 'candidate');
markMatrixRun();
const scenarios = selectScenarios(Object.values(SCENARIOS), undefined, true).filter((_, i) => i % 4 === 0);
assert(scenarios.some(s => s.name === 'millers'));
for (const scenario of scenarios) {
  console.log('TRACE_SCENARIO ' + scenario.name);
  if (scenario.name !== 'millers') { runScenario(scenario); continue; }
  // Override only the measured scenario's seed and optional treatment.
  // Never run the prefix under the experimental policy.
  const seeded = seed === 'quern' ? scenario : { ...scenario, config: { ...scenario.config, seed } };
  const configured = policy === 'gather'
    ? { ...seeded, config: { ...seeded.config, ai: { ...seeded.config.ai, researchMaterialGather: true } } }
    : seeded;
  const { result: report, audit } = withDiscoveryAudit('division_of_labour', () => runScenario(configured));
  const evidence = {
    arm, policy, seed: report.seed, steps: report.stepsSimulated, requestedSteps: report.stepsRequested,
    resourceSamples: report.samples.map(({ tick, resources, foodInWorld, depletedNodes, stored }) =>
      ({ tick, resources, foodInWorld, depletedNodes, stored })),
    survivalSamples: report.samples.map(({ tick, population, avgHunger, avgThirst, avgFatigue, avgCold, avgHealth, techKnown }) =>
      ({ tick, population, avgHunger, avgThirst, avgFatigue, avgCold, avgHealth, techKnown })),
    allChecks: report.checks,
    discovery: discoveryRouteEvidence(report.telemetry),
    labourCounters: Object.fromEntries(Object.entries(report.telemetry).filter(([key]) =>
      key.includes('division_of_labour') || key.includes('job'))),
    jobs: report.jobs, sleepStarts: report.wildlife.sleepStarts,
    sleepFatigueFalls: report.wildlife.sleepFatigueFalls,
    buildings: report.buildings, home: report.home,
    checks: report.checks.filter(c => ['jobs-bias-work','discovery-is-situated','sleep-restores'].includes(c.id)),
    audit,
    researchCounters: Object.fromEntries(Object.entries(report.telemetry).filter(([key]) => /^(conceived_|idea_abandoned_|reasoned_out_|practised_|proven_|discovered_|mastered_|refined_|prototyped_|trial_|research_material_gather_)/.test(key))),
  };
  console.log('RESEARCH_SLOTS ' + JSON.stringify(evidence));
  writeFileSync('research-slots.json', JSON.stringify(evidence, null, 2) + '\n');
  break;
}
