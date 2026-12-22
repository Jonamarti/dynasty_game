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

## Slice 2 — browser laboratory (DEV builds only)

Run `npm run dev` and open `/?debug=1&seed=survival-test&lang=es`. This opens the independent laboratory directly, without booting the normal game or reading/writing its saves. In the normal Vite DEV game press F2 to open the lab in a new tab; add `?debugTools=1` (or append it to existing URL parameters) for the visible touch-friendly DEV launcher. The normal tab continues according to its own pause state. Use the lab's return link or close its tab to return. The lab uses a small standalone detailed world, one band, four founders, no predators/game herds; it is manually stepped and does not render the normal map. Default seed is `developer-lab`; explicit seed from the URL is retained. The command console and inspector share the same session and update after API or UI commands. UI language is Spanish or English.

```js
DynastyDebug.listPeople()
DynastyDebug.execute('npc.need.set 1 hunger 95') // use a real living ID from the list
DynastyDebug.inspect(1)
DynastyDebug.execute('time.step 20')
DynastyDebug.report()
```

The API exists only in the isolated lab, exposes no mutable references and has no access to the normal simulation or localStorage. Report export is JSON with build identity, seed, initial and final checkpoints and up to 100 command history entries. The bounded history is not a guaranteed complete replay; the final checkpoint reproduces final state. In-memory snapshots disappear on reload; import/persistent debug slots and live-world editing remain future work. No normal game's save, renderer or execution owner is replaced. Production Vite build ignores the debug parameters; a build-time guard rejects emitted command API/launcher markers. Three browser tests registered: real console/API and snapshot continuation, storage isolation, normal-to-lab F2/touch launcher. Full CI pending.

## Slice 3 — knowledge and actual meals

New commands: `npc.skill.set <id> <skill> <0..100>`; `npc.tech.grant <id> <tech>` (explicit existing prerequisites; preserves known refinements, clears corresponding obsolete idea, no discovery/lesson event; world-level derived era/census refreshes at the normal daily boundary); `npc.belief.observe <id> eat:food|sick:food <value> <alpha>` (synthetic told evidence via existing bounded learning, not an actual meal; risk 0..1, expected nutrition 0..1000, alpha positive <=1); `npc.eat <id> <food>` (calls actual Simulation.eatItem, consumes inventory, uses real disease RNG/physiology/learning, no forced illness outcome). The explicit meal tests ingestion, not autonomous food selection. Skills, refinement and ideas are now inspectable; deep-cloned inspection prevents leaking nested references. Four new tests include exact normal-eat parity and rejected-edit atomicity. No gameplay or baseline changes. Death, resurrection, live world and breakpoints remain separate. Full exact CI required.

## Slice 4 — controlled pantry preparation (#170/#67/#75)

`storage.list` and `storage.inspect <building id>` expose detached storage snapshots (position, type, owner, completion, damage, capacity, free room and contents). They include unfinished and special stores for diagnosis. `storage.add <building id> <food> <amount>` and `storage.remove <building id> <food> <amount>` operate only on completed, sound ordinary storage; pens and traps are read-only to preserve their separate production and draft-reservation contracts. Positive fractional food stacks only; reject insufficient room or stock without changing the checkpoint. These are explicit synthetic sources/sinks in the isolated lab, not normal NPC withdrawals, deliveries or player permissions. The browser console and headless replay use the same commands; no normal save access or game changes.

Example (choose an actual completed ordinary storage ID from storage.list): add berries, remove them, add fish, step real simulation ticks, inspect the NPC and replay from the same initial checkpoint. The commands do not construct buildings or grant access to actors. Four new tests cover detached inspection, exact fractions, atomic refusals and reproducible replay with ticks; existing fast suite registration retained. Full CI required, no local execution.

## Slice 5 — bounded survival watches and action-target inspection (#170/#93/#177)

`time.until.need <id> <need> <at-least|at-most> <threshold> <max ticks>` and `time.until.action <id> <survival action> <max ticks>` check the initial state and after each complete real simulation tick. Thresholds inclusive, tick limit 1–1000; need names as above. Supported action IDs: idle, eat, drink, ask_water, explore, forage, pick, hunt, reap, pickup, take, store, bring_food, give, nurse, sleep, rest, shelter, craft. Results distinguish matched, limit, dead and actor_unavailable; include exact executed ticks and observed value/action and building target. A limit is a successful observation, not proof of failure to satisfy the need. Mid-tick actions completed before the boundary are not visible; this is not an event-level breakpoint. No scoring rerun, forced action or new RNG draw. Inspect includes real target IDs, action timer, lastActionTick, workedTicks and carrying capacity. Same isolated console and headless replay; no live-world changes.

Example (use a living ID from npc.list): `npc.need.set 1 hunger 95`, `snapshot.save hungry`, `time.until.action 1 take 200`, `npc.inspect 1`. If a storage ID is present, inspect its contents; step manually after a stock change. Restore hungry and repeat. Six tests cover detached target data, zero-tick equality, actual threshold crossing, exact timeout, real action/target observation, invalid-input rollback and deterministic replay. Existing fast suite registration retained. Full exact CI required, no local execution.

## Slice 6 — bounded real decision trace (OBS-1a, #170/#231)

`npc.trace <id> <1..60 ticks>` advances the same isolated laboratory through ordinary complete simulation ticks, just like time.step. It returns a versioned report with initial/end tick, actual steps, terminal status (limit/dead/actor_unavailable), before/after actor state and a decision list for each tick. It stops early if the actor dies or leaves the owner. It attaches only to the actual Person object in the staged session, never a global ID, and detaches in finally. Commands are available via the existing browser console and headless runner; no new live-game UI or public debug API. It is an advancing command, not a read-only inspection.

Example: save a snapshot, prepare hunger/thirst via the registered fixture commands, run `npc.trace 1 30` (use a living ID from npc.list), inspect the JSON, restore, run `time.step 30` and compare the final canonical checkpoints. Repeat or use subsequent bounded traces; the existing report export includes the command result in history. At most 120 decisions per command, explicit droppedDecisions per frame. Empty decisions with zero drops mean no think was captured at that tick, not stale scores or no action.

Each real think records the positive score rows as returned by the existing scorer (stable row index within this decision; duplicate verbs retained), permitted and final pool membership by actual row reference, current drive pressures, preferred drive, chosen verb and exact winning row when available, branch source, RNG state-change indicators (arbitration and final selector only, not subsequent setup/commitment draws), shared survival target fields, state at choice and after think. Restricted no-action, fallback wander and continuing route do not invent a winning row. Urgent food/explore can bypass the final pool. Shared targets are not per-row provenance. No additional score calls, RNG draws, new stream, changed selection rules, checkpoint fields or normal-game state. Do not equate scored offers with physical feasibility, assume missing rows scored zero, or infer a causal meal, sleep, roof or work result from a net tick delta. OBS-1b will add actual execution events; reasons inside score and per-candidate provenance require later instrumentation. Existing DEV-only session behavior and production bundle guard retained.

Six focused tests appended to the existing fast-registered suite: actual trace vs clean complete checkpoint, skipped think, identity and detachment, restricted empty choice, duplicate-row selector control, rejected commands/replay/detachment. Full exact GitHub CI and R13 verification pending at publication; no local run. No gameplay or version changes.

## Slice 7 — explicit physical effect witnesses (OBS-1b, first increment)

The existing `npc.trace <id> <1..60 ticks>` now returns schemaVersion 2 with per-tick effects and droppedEffects. Same canonical checkpoint and real ticks, no new commands or public UI. The decision records are unchanged. Only the selected Person object's recorder is attached, detached in finally even if stepping fails; a direct meal/nursing is visible to either selected participant. Maximum 512 physical events per command, explicit overflow, independent of the 120 decision cap. Event order is within the effects list; do not infer a total sequence or a persistent decision/action correlation ID from a shared tick.

| kind | Actual mutation/notification witnessed | Limit |
|---|---|---|
| meal | Accepted exact pack or already-debited portion, immediate hunger/thirst before and after the existing illness roll, nominal nutrition/hydration separately, actual recipient and provider where the calling verb supplies it | No fabricated donor for an unknown source; pack providerAction is current label, not evidence that Brain chose it. Not long-term nutrition. |
| water | Real fresh or salt branch, actual clamped thirst/health changes at the executor | Not volume, source discovery or a planned trip. No-water refusal is not an intake. |
| fatigue_recovery | Real admitted sleep/rest/shelter recovery write; before/after, quality used, selected building and surface where applicable | A zero recovery can still be an admitted tick; a selected surface ID is not independent proof of roof geometry. |
| thermal_update | NeedsSystem's actual cold write and already computed protection/exposure terms | Actual model protection, not clinical temperature or a new geometry observer. Can occur before an action decides, and can prevent a rise without reducing cold. |
| nursing | Actual completed relief of baby, nurse and baby IDs, before/after | No new per-feed maternal charge or inferred milk amount. |
| hunt_meat_credit | Actual pack meat credit at killed-quarry branch and offered yield | Not total carcass conservation, fat/hide/bone yield, hunt attempt, or meal. |
| stop_notice | Simulation.noteStop before its player-facing filtering, target and reason at notification | Not necessarily a completed interruption; other direct notice paths and silent finishes are not yet covered. |

No changes to rates, physical rules, knowledge, RNG, save format, simulation version, CI, historical references or acceptance gates. The source call sites supply the known provider only to the observer; no new gameplay data is passed into selection. No generic inference from tick deltas. Uninstrumented effects and unfinished work progress remain unknown, not zero. Next increment: work progress/actual inventory and structure debits, lifecycle outcomes, additional stop paths and exact decision/attempt identity, after this candidate's verification. Seven focused tests in two already fast-registered suites cover fractional and risky meals, donor/recipient, fresh/salt/no water, rest/sleep admission, bounded records, full checkpoint parity including real thermal samples, and the actual stop-notice boundary. Controls of isolated executor methods use prepared/stubbed travel or wake gates and do not claim autonomous capability. Exact combined CI/R13 and matrix comparison required; no local run.

## Experimental slice 8 — scoped gates (OBS + #234 V1c, 2026-12-19)

This branch reconciles exact #232/#233 with #235/#236 for validation only.
`npc.trace` schemaVersion 3 adds `entryChecks` to each actual decision and
`gateChecks` / `droppedGates` to each tick frame. No second observer, score
rerun, new RNG, state, telemetry counter, or selection filter. With no
subscription, no shadow entry queries or observation objects are constructed.

Entry water lookup records the actual winning legacy source (shore or well)
and visible/remembered provenance from its existing branch, not an extra
search. Its outcome is uncertain: absence of a known offer is not absence
of water, and a known offer is not physical arrival. Entry own-pack and
positive sleep/rest body checks are **shadow** queries, not gates used by
selection; they expose only the shared target or body snapshot, not per-row
target provenance. The real permitted/final rows remain unchanged.
Execution witnesses are recorded at the actual continuation interruption
and body checks (body omitted when the earlier gate stops), actual water
arrival, and meal transaction acceptance/rejection. An accepted transaction
is not itself a relief, and a zero-effect admitted rest is possible. Effects
remain independent. Gate cap 512 per command, explicit drops, no total
ordering across lists or persistent attempt identity. No route/permission/
capacity coverage claim, no arbitration change, no policy decision for
missing offers, risk, orders, minors or care. Reconcile and verify before
functional use; master and original OBS PRs are not modified.

## Experimental slice 9 — admitted rows (#234)

Schema 4 adds admitted membership per row (after the outer allowed filter, before arbitration), and actual admissionPolicy. Body checks are shadow in the unchanged legacy default, enforced only under an explicitly opted-in Brain on an eligible autonomous adult. The same result drives admission and observation. Unknown water/pack/risk/route checks do not veto. No new UI or default policy; see the independent experiment contract.

## Experimental slice 10 — simultaneous drive competition (#234 V2)

Schema 5 adds arbitrationPolicy, competingDrives and inJointNeedPool per actual row. In eligible_union and joint, record the real union of existing eligible answered drives and protected rows; joint leaves all admitted rows in the final competition. Dominant leaves the new comparison fields null. No observer rescore or extra RNG; existing urgent/route branch and physical effect traces still identify what happened. Default legacy/dominant and ordered/child/player behavior retained. See [V2 experiment](m16-234-v2-drive-arbitration.md).
