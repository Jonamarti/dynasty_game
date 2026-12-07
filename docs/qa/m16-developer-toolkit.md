# Dynasty Developer Toolkit — slice 1 (#170)

This is the isolated TypeScript command core, not yet a browser console. It is not imported by the public game. Create a fresh standalone detailed world, or explicitly clone a standalone canonical checkpoint. Never attach it to the live world root or shared allocator. Do not feed geographic/parked/compact fixtures into this first slice.

```ts
import { DebugSession, runDebugScenario } from '../src/debug/DebugSession.ts';
const lab = DebugSession.create({ seed: 'survival-test' });
const list = lab.execute('npc.list');
// Choose a living id from list.value, e.g. 1 only if actually present.
lab.execute('npc.need.set 1 hunger 95');
lab.execute('inventory.add 1 berries 1');
lab.execute('snapshot.save before');
lab.execute('time.step 100');
lab.execute('npc.inspect 1');
lab.execute('snapshot.load before');
```

Commands: help, npc.list/inspect, npc.need.set (five registered needs, 0–100), npc.health.set (1–100, no implicit death), inventory.add/remove (ordinary edible stacks only, fractional amounts supported, full capacity and exact availability checked), time.step (1–1000 real ticks), snapshot.save/load (four named checkpoints), world.validate (canonical checkpoint validation, not a proof of every gameplay invariant). All modifications are explicit debug state preparation, not real harvesting, healing or feeding. No arbitrary property paths, eval, equipment manipulation, death/resurrection or world travel.

Commands return discriminated success/error results; inspection/history/checkpoint are detached copies. Candidate mutations operate on a reconstructed owner and commit only after checkpoint validation. This is intentionally expensive and suitable for bounded laboratory commands, not a per-frame UI update. Existing global diagnostic counters and lastScores are outside checkpoint state; this slice does not promise rollback or isolation of those observers, and independent sessions must not be interleaved when collecting global telemetry. No RNG stream changes; time goes through Simulation.step. Session is synchronous and manually stepped; no wall-clock loop or normal autosave.

runDebugScenario(checkpoint, commands) executes at most 100 commands, stops at first failure and returns final checkpoint/results/history. Reproducibility requires the same build and initial checkpoint. Seven focused tests registered fast, including snapshot continuation and exact repeat. Full CI pending; no local run.

Next: browser QA adapter with separate saves and F2/mobile UI; CLI fixture file runner, structured reports, watches; expanded state mutations with subsystem-specific invariants. Normal game rules, public bundle and version are unchanged by this slice.

## Slice 3 — knowledge and actual meals

New commands: `npc.skill.set <id> <skill> <0..100>`; `npc.tech.grant <id> <tech>` (explicit existing prerequisites; preserves known refinements, clears corresponding obsolete idea, no discovery/lesson event; world-level derived era/census refreshes at the normal daily boundary); `npc.belief.observe <id> eat:food|sick:food <value> <alpha>` (synthetic told evidence via existing bounded learning, not an actual meal; risk 0..1, expected nutrition 0..1000, alpha positive <=1); `npc.eat <id> <food>` (calls actual Simulation.eatItem, consumes inventory, uses real disease RNG/physiology/learning, no forced illness outcome). The explicit meal tests ingestion, not autonomous food selection. Skills, refinement and ideas are now inspectable; deep-cloned inspection prevents leaking nested references. Four new tests include exact normal-eat parity and rejected-edit atomicity. No gameplay or baseline changes. Death, resurrection, live world and breakpoints remain separate. Full exact CI required.
