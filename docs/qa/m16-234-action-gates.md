# #234 V0 / V1a — shared action gates without policy change

2026-12-18 · candidate based on exact master `516c5084d59418c443ec95ebd2548f103a407a66` (0.16.65-alpha).
This is a neutral extraction, not a correction of the starvation loop. The
original utility scorer, personality, knowledge, orders, choice RNG, drive
arbitration, physical execution, targets, thresholds and persisted state
remain authoritative. No new config or version change.

## Sources and scope

[Issue #234](https://github.com/Jonamarti/dynasty_game/issues/234) §0–4;
[A19, especially AI-01..06](https://github.com/Jonamarti/dynasty_game/blob/46ac8e6fb158545dc59fcd72b3a8a456347fff2b/docs/qa/ai-architecture-audit.md);
[B1–B5, B22–B26](https://github.com/Jonamarti/dynasty_game/blob/46ac8e6fb158545dc59fcd72b3a8a456347fff2b/docs/qa/ai-action-contracts.md);
[D1–D8 §18](https://github.com/Jonamarti/dynasty_game/blob/46ac8e6fb158545dc59fcd72b3a8a456347fff2b/docs/qa/ai-refactor-plan.md).
Follow [mechanism first](m16-mechanism-first-verification.md) and
[isolated capabilities](m16-isolated-capabilities.md). #232 (OBS-1a,
a3b7d244) and #233 (OBS-1b, ce867a8c) remain open drafts, the latter
stacked on the former, not dependencies silently integrated here.

## V0 — responsibility and directed inventory

| Owner / producer | Reader and point of loss | Contract to preserve / change later |
| --- | --- | --- |
| NeedsSystem, Circadian, Drives | Brain.score; body fatigue vs perceived fatigue, urgencyCurve 0–1 | Body snapshot is not utility. AI-03 scale discrepancy is R0, no coefficient change. |
| Brain.score / Found | positive rows, shared food/water/rest target; sleep guard fatigue >0, rest score; score zero or missing not proof of impossibility | Offer = verb + target + beneficiary + motive + source of knowledge; distinguish current shared targets from true per-row identity. |
| Brain.think | allowed outer filter; COMMITMENT_DRIVES / actionAnswersDrive; final decisionPool; urgentDrink reads already-filtered pool; other urgency branches inspect pool; continuingRoute and chooseAmongBest | Preserve exact ordering and choice draw in V1a. AI-02 needs a later arbitration decision; do not make a new hard priority. |
| Brain.setup / Simulation.step | prepares action, targets, timer and commitment; orders and committed actions skip think; ActionSystem.execute follows | Entry query cannot mutate action, timer, targets or RNG. Revalidate at execution, not a promise of future reach. |
| ActionSystem.interruption / workLimit | danger, crying baby, work telemetry, needs (optional), child reunion, stretch ceiling; workLimit uses pull progress and order | AI-01 cross-veto is policy/phase, not physical incapacity. Do not query interruption from Brain: it increments telemetry. |
| ActionSystem.wakeReason / doRest / doSleep | before movement and recovery; interruption first, then thirst >45, hunger >50, fatigue <=0; ordered rest ignores rested only | V1a extracts the body-only rules. Physical vs perceived fatigue and prior interruption order unchanged. Cold is absent intentionally. |
| ActionSystem.reachBuilding / travel / doSleep | permission, completion, travel, admission, real roof entry, furniture, recovery | Never claim route/admission from the body gate. AI-06 / #49 geometry independent. |
| ActionSystem.stop / finish / abandon | existing prefix counter, onStopped, noteSaw, finish; real effects distinct from nominal labels | Keep legacy lifecycle and stop reasons; #170 trace should observe actual checks, not rescore. V4 later owns attempt identity and progress. |
| Brain bestFoodFor / visible or remembered water; consumeFood / doDrink | known candidate vs real amount, physical source, route, revalidation and debit | Next V1 slices: quantity >0 and accepted food; known water/permission; then arrival/actual debit. Risk #167 is not physical impossibility. |
| Compact/offmap/macro | own approximations, clocks and owners | D6/D7 later; no detailed Brain or new ledger there. |

## Proposed public contract (V0, not a universal boolean or new planner)

Use a scoped assessment for a specific offer, rather than a single
`allowed` for all verbs. Stable phase IDs: `entry`, `travel`,
`preparation`, `act`, `continuation`. Stable result categories:
`admissible` (this scope cleared only), `physically_impossible`
(verified physical prerequisite absent), `rule_refused` (current policy),
`uncertain` (unobserved, stale, or requires arrival), and `risky`
(realizable, with known risk). Reasons are machine IDs; carry stage and
scope, not a localized sentence. A normal continuation termination
(e.g. rested) is not a physical failure or permanent rejection.

Context: actor ID, verb, offered target (kind/identity/coordinates when
known), beneficiary, explicit order vs autonomous, current phase and
knowledge provenance. At entry, own body/inventory, visible facts and
legitimately remembered data may be read; unknown remote stock, hidden
occupants, route obstacles or changed permissions stay uncertain. At
execution the physical owner revalidates actual target, admission, reach,
capacity and debit. Knowledge may change only through existing perception
or real results. No global entity scans, scoring twice, executor calls or
RNG/telemetry from an assessment. Don't treat one failed target as an
impossible verb. Keep actual target and outcome distinct from utility.

V1a implements the narrow typed `RestBodyAssessment` with scope
`body`, stable reasons `thirsty`, `hungry`, `rested`, and the
ordered-rest override (reason rested, no stop). Shared constants avoid
per-query result allocation; no Person or world dependency. This predicate
can be queried at entry and continuation; only the real executor is wired
in this neutral slice. The existing `interruption` still runs first
(including telemetry, danger, dependent and work ceiling). A returned
body-admissible result is not a full offer-admission claim. No new observation
counters: existing onStopped and woke_/rest_ended_ reasons remain identical.
After the #170 drafts are reconciled, attach actual scope/phase/result at the
point of evaluation, including clear results and ordered-rest override,
not a new observer or a reconstructed result. Until then OBS cannot claim
to have captured a complete feasibility evaluation.

## Alternatives and R0

A. Extract pure scoped contracts first (chosen for neutral slice). Keeps
source-of-truth in the owner and can be evaluated without side effects;
entry and execution snapshots need distinct provenance.
B. Ask ActionSystem.interruption/execute from Brain (rejected: telemetry,
state, physical omniscience, changed call order).
C. Filter all positive rows by a new global priority or per-verb fallback
(rejected: AI-02, duplicates utility/commitment and loses valid alternatives).

For V2 compare current drive filter, drive as orientation without a second
weight for the same pressure, and joint competition among admissible offers
with existing commitment and protected care/defense. No selection policy
chosen. R0: risk when no clear offer, scale AI-03, urgency/commitment
interaction, no-action contract (wait/reobserve vs existing wander, no
permanent suppression), D2 physiology, D3 attempt identity, D4 knowledge,
D5 orders/family, D6–D8 owner/LOD/material conservation. Record and seek
owner review before changing behavior. #228, #49 and #91 remain separate;
#229/#230 remain the future single physiological ledger; #30 is territorial
foresight, not this gate.

## Verification and recipe

Pure test compares 3,072 body/verb/order/clock combinations against an
independent transcription of the master rule (strict > boundaries,
thirst first, order exception). Focused real executor tests in
circadian-sleep exercise ordered rest and simultaneous needs and unchanged
stop counters, alongside existing real recovery and movement controls.
These direct-action controls are not autonomous capability proof.
Existing fast, full/unit, R13, E2E and matrix policies are retained.

The exact [14-scene winter recipe](https://github.com/Jonamarti/dynasty_game/blob/a79b3412baab568ecf3e1d64eaf94c9d2bb0d864/tools/m16-227-observer-winter.mjs)
and [protocol](https://github.com/Jonamarti/dynasty_game/blob/a79b3412baab568ecf3e1d64eaf94c9d2bb0d864/docs/qa/m16-227-observer-winter.md)
remain the paired regression fixture. Compare clean master vs clean extraction
all 81 canonical boundaries per scene, prepared geometry, final actor state,
regular telemetry and max counters; no observation implementation copied.
Run same-build checkpoint continuation and R13 in normal suite. No forced
autonomous selection, need freezing, favorable seed or matrix re-pin.
Prior [50390385011](https://github.com/Jonamarti/dynasty_game/actions/runs/50390385011)
is historical evidence, not this candidate's result. It measured repeated
sleep stops and absent intake in five scenes, not universal physical reach,
care/danger coverage or demographic causality.

Acceptance remains pending CI: exact paired lab, fast, full and raw matrix
comparison to exact master. Inherited three strict blockers and six paused
transitions must remain reported; no automatic merge/close. After neutral
parity, next PR adds staged eat/drink offer gates and actual observer integration;
functional selection waits for reviewed R0 decisions and red/green tests.
