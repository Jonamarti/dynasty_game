/** #234 V1b: exact clean/clean parity of the unchanged #227 winter recipe.
 * No observers, policy, fixture or gate changes. Fail closed on missing data. */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
assert(dir, 'output directory required');
const read = mode => JSON.parse(readFileSync(join(dir, mode + '.json'), 'utf8'));
const base = read('master-clean'), candidate = read('candidate-clean');
assert.equal(base.mode, 'master-clean');
assert.equal(candidate.mode, 'candidate-clean');
const labels = [
  'calm-doorway', 'calm-outside', 'hungry-inside', 'thirsty-inside',
  'hungry-doorway', 'thirsty-doorway', 'no-staged-intake', 'calm-tired-inside',
  'hungry-inside-low-cold', 'thirsty-inside-low-cold',
  'both-inside', 'both-inside-low-cold', 'both-inside-low-fatigue', 'both-doorway',
];
const summary = [];
assert.deepEqual(base.rows.map(r => r.spec.label), labels);
assert.deepEqual(candidate.rows.map(r => r.spec.label), labels);
for (let i = 0; i < labels.length; i++) {
  const a = base.rows[i], b = candidate.rows[i], label = labels[i];
  assert.deepEqual(b.spec, a.spec, 'spec ' + label);
  assert.deepEqual(b.prepared, a.prepared, 'initial scene ' + label);
  for (const row of [a, b]) {
    assert.equal(row.samples.length, 81, 'complete initial + 80 ticks ' + label);
    assert.deepEqual(row.samples.map(s => s.tick),
      Array.from({ length: 81 }, (_, n) => row.prepared.tick + n), 'contiguous ticks ' + label);
    assert(row.samples.every(s => /^[a-f0-9]{64}$/.test(s.hash)), 'canonical digests ' + label);
    assert.deepEqual(row.frames, [], 'clean arm must not attach observers');
    assert(row.telemetry && Object.keys(row.telemetry).length > 0, 'real counters ' + label);
    assert(row.max && typeof row.max === 'object', 'max counters ' + label);
  }
  assert.deepEqual(b.samples, a.samples, 'checkpoint every boundary ' + label);
  assert.deepEqual(b.final, a.final, 'final actor ' + label);
  assert.deepEqual(b.telemetry, a.telemetry, 'normal telemetry ' + label);
  assert.deepEqual(b.max, a.max, 'normal max telemetry ' + label);
  summary.push({ label, boundaries: 81, initial: a.samples[0], final: a.samples[80],
    finalActor: a.final, counters: a.telemetry, max: a.max });
  console.log('PARITY ' + label + ': 81 checkpoint boundaries, actor and telemetry identical');
}
const result = { schema: 1, baseline: '0a3bd8fec5bccb25128c2eeaf7a4c651b0ad9cc3', candidate: '3aea97e2ff898df0c8397c94875916f4aa6ed643',
  recipe: 'a79b3412baab568ecf3e1d64eaf94c9d2bb0d864', scenes: 14, ticksPerScene: 80, canonicalBoundariesCompared: 1134,
  simulationTicksExecuted: 2240, summary };
writeFileSync(join(dir, 'summary.json'), JSON.stringify(result, null, 2) + '\n');
console.log('PARITY: 14/14 scenes, 1,134 paired boundaries; exact clean V1a parent versus clean V1b.');
console.log('This establishes neutral extraction in these fixtures, not a behavioral fix or OBS integration.');
