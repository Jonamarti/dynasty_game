# M16: spatial query perimeter cost, 2026-12-25

Refs #93, #95, #170. Behavior-preserving independent performance slice;
no mechanics, RNG, seed pins, checkpoint schema or thresholds changed.
Baseline master `e586698a3603e564c7c3749a5d61d9d6b5b04841`.

## Why
A 20,000-step Generations CPU profile on the local recovery candidate
showed `SpatialHash.findNearest` around 3.39 s self out of 75.05 s
sampled. Each ring visits the perimeter only but the old loop checks every
interior position. The new stride traverses exactly the same perimeter,
row-major, without examining the interior. Both single and grouped queries
keep strict distance cutoff, insertion order, tie resolution, early exit and
predicate evaluation order.

## Evidence
- Existing spatial and place-memory tests plus new perimeter tests: 21/21.
- Additional local cross-version probe: 2,000 points, 5,000 deterministic
  queries, complete returned IDs and predicate invocation sequences identical
  for single and grouped queries. Checksum 18,792,519. This probe includes
  negative coordinates and varied radii.
- 7 alternating microbench pairs, median old 158.84 ms, new 121.61 ms;
  noisy and not a whole-simulator speed estimate.
- Three independent process pairs, Generations prefix 12,000 steps, Node
  22.23.3, same machine, no profiler, alternate order. Elapsed within the
  native `runScenario` (ms): 47744.10→47658.33; 45708.62→42890.84;
  49525.84→45025.84. Median 47744.10→45025.84, about 5.7% less elapsed
  locally. Each pair's 148 non-performance checks identical. Not an official
  runner budget or general performance guarantee.
- Full native Millers, Generations, Hearths: all 445 non-performance rows
  (including details) exactly unchanged; known failures 4/149, 10/149,
  9/150 respectively remain. All three native commands exit 1. Do not call
  them passing, reduce the gate, or claim a mechanics correction.

Reproduce focused tests with `npx vitest run src/sim/__tests__/spatial.test.ts
src/sim/__tests__/spatial-perimeter-order.test.ts
src/sim/__tests__/place-memory.test.ts src/sim/__tests__/place-memory-exact.test.ts`.
Use `tools/headless.ts` through the repository's existing `sim:check` command
for each named scenario; compare status AND details excluding only elapsed
performance measurements, separately report those measurements. For the
paired prefix, import `SCENARIOS, runScenario` from `tools/simcheck.ts` and
measure `runScenario(SCENARIOS.generations!,12000)` using `performance.now`,
with independent processes, alternating order and unchanged host.

No CI re-run for this draft. Full stage gates and integration remain pending.

Additional checks: determinism 11/11; focused TypeScript check of the
index and new test passed. Full local typecheck could not pass because this
source-only checkout lacks art generator files; base and candidate produced
byte-identical diagnostics. This is not a full-build verification.
