import { writeFileSync } from 'node:fs';
import { SCENARIOS, runScenario } from './simcheck.ts';
import { setExperimentalNeedleBonePickup } from '../src/sim/ai/Brain.ts';

const [arm, scenarioId, output] = process.argv.slice(2);
if (!['off', 'on'].includes(arm) || !['hunters', 'stewards', 'millers'].includes(scenarioId) || !output) {
  throw new Error('Usage: <off|on> <hunters|stewards|millers> <output>');
}
const source = SCENARIOS[scenarioId];
if (source.world) throw new Error('This lab only turns on at new-world setup.');
const report = runScenario({
  ...source,
  setup(sim) {
    source.setup?.(sim);
    setExperimentalNeedleBonePickup(sim.world, arm === 'on');
  },
});
const checks = report.checks.filter(row => row.id !== 'perf-budget');
const result = { arm, scenarioId, checks };
writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({
  arm, scenarioId,
  selected: checks.filter(x => ['kills-are-butchered-for-bone', 'hills-see-farther',
    'people-act-on-what-they-know', 'shelter-protects-from-cold'].includes(x.id)),
  rawFailures: checks.filter(x => !x.ok && !x.skipped).map(x => x.id),
}));
