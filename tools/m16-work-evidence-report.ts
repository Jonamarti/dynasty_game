/** Existing scenarios, identical pinned engine and seeds in the enabled/disabled arms. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { SCENARIOS, runScenario, markMatrixRun, type Report } from './simcheck.ts';
import { selectScenarios } from './scenario-selection.ts';
import { withWorkEvidenceAudit } from '../src/sim/knowledge/WorkEvidenceAudit.ts';

const target = process.env.TRACE_SCENARIO;
const mode = process.env.TRACE_MODE;
assert(target === 'millers' || target === 'labour');
assert(mode === 'off' || mode === 'on');
markMatrixRun();
const scenarios = target === 'millers'
  ? selectScenarios(Object.values(SCENARIOS), undefined, true).filter((_, i) => i % 4 === 0)
  : [SCENARIOS.labour!];
assert(scenarios.some(s => s.name === target));
function stable(report: Report) {
  const { wallClockMs, stepsPerSecond, checks, ...rest } = report;
  return { ...rest, checks: checks.filter(c => c.id !== 'perf-budget') };
}
for (const scenario of scenarios) {
  console.log('TRACE_SCENARIO ' + scenario.name);
  if (scenario.name !== target) { runScenario(scenario); continue; }
  const measured = mode === 'on'
    ? withWorkEvidenceAudit(() => runScenario(scenario))
    : { result: runScenario(scenario), audit: null };
  const report = measured.result;
  const evidence = { target, mode, report: stable(report), audit: measured.audit,
    performance: { wallClockMs: report.wallClockMs, stepsPerSecond: report.stepsPerSecond } };
  writeFileSync('work-evidence.json', JSON.stringify(evidence, null, 2) + '\n');
  console.log('WORK_EVIDENCE_READY ' + JSON.stringify({
    target, mode, steps: report.stepsSimulated,
    groups: measured.audit && { attempts: measured.audit.attempts.length,
      extractions: measured.audit.extractions.length, exposures: measured.audit.exposures.length,
      alongside: measured.audit.alongside.length, dropped: measured.audit.dropped },
  }));
  break;
}
