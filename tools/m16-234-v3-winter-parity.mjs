import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
assert(dir, 'pass the directory holding all four unmodified arm outputs');
const read = (build, mode) => {
  const x = JSON.parse(readFileSync(join(dir, `${build}-${mode}.json`), 'utf8'));
  assert.equal(x.mode, mode, build);
  assert.equal(x.rows.length, 14, build);
  assert.equal(new Set(x.rows.map(r => r.spec.label)).size, 14, 'duplicate scene');
  for (const r of x.rows) {
    assert.equal(r.samples.length, 81, r.spec.label);
    assert.equal(r.frames.length, mode === 'union-observed' ? 80 : 0, r.spec.label);
    r.samples.forEach((s, i) => {
      assert.equal(s.tick, r.prepared.tick + i, r.spec.label);
      assert.match(s.hash, /^[0-9a-f]{64}$/);
    });
    r.frames.forEach((f, i) => assert.equal(f.tick, r.samples[i + 1].tick, r.spec.label));
  }
  return x;
};
const baseClean = read('baseline', 'union-clean');
const nextClean = read('candidate', 'union-clean');
const base = read('baseline', 'union-observed');
const next = read('candidate', 'union-observed');
function compare(a, b, name, traces) {
  let worldBoundaries = 0, traceFrames = 0;
  a.rows.forEach((r, i) => {
    const s = b.rows[i];
    const label = `${name}/${r.spec.label}`;
    for (const field of ['spec', 'prepared', 'final', 'telemetry', 'max'])
      assert.deepEqual(s[field], r[field], `${label}/${field}`);
    r.samples.forEach((sample, j) => {
      assert.deepEqual(s.samples[j], sample, `${label}/world tick ${sample.tick}`);
      worldBoundaries++;
    });
    if (traces) r.frames.forEach((frame, j) => {
      assert.deepEqual(s.frames[j], frame, `${label}/trace tick ${frame.tick}`);
      traceFrames++;
    });
  });
  return { name, scenes: a.rows.length, worldBoundaries, traceFrames };
}
const result = [
  compare(baseClean, nextClean, 'cross-build clean', false),
  compare(base, next, 'cross-build observed', true),
  compare(baseClean, base, 'baseline observation transparency', false),
  compare(nextClean, next, 'candidate observation transparency', false),
];
writeFileSync(join(dir,'parity.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
