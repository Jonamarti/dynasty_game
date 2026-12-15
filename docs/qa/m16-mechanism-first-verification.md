# M16: mechanism-first verification — owner direction 2026-12-01

## Decision and scope

The owner prioritizes repairing basic mechanics before population balance, variety
or new NPC decision randomness. Preserve seeded determinism and same-build replay.
A world that follows different actions after a legitimate fix is not automatically
nondeterministic or broken. Future decision variability, if requested, must use
seeded, persisted RNG streams and reproducible configuration; do not add it now.

Current release stays alpha. No changes to gameplay, coefficients, RNG, historical
fixtures, or acceptance thresholds in this tooling phase. The existing R13/R21/R22,
full verification verdict and matrix comparator remain operative. The report below
is a **shadow diagnostic**, not permission to merge a red PR.

Owner update 2026-12-09 (#182): the new separate CI gate temporarily pauses
historical adverse transitions in the emergence layer only. All raw comparisons,
classification and measurements remain. Other layers and coverage stay strict;
R13 and reference advancement are unchanged. See [isolated capabilities](m16-isolated-capabilities.md).
The proposed long-term review policy below is deferred, not approved by this pause.

## Audit of the current registered matrix

Reference master: `d2425799484ccd7fd79c5ff9317bdd89ad569736`. `fixtures/matrix-baseline.json` contains 49 scenarios,
169 distinct check IDs and 4,354 registered scenario/check instances:
1,872 historical passes, 151 failures and 2,331 N/A. These are counts of the
frozen reference, not a new simulation run or the present game's health.

The classification catalog is exhaustive against that inventory and explicitly
records the reason for every check, including ones whose names overstate the
predicate. Classification describes what evidence a check supplies; it is not a
waiver, and a group containing several checks is not a proof of their validity.

| Layer | Distinct checks | Interpretation |
| --- | ---: | --- |
| Integrity | 5 | Numerical, geometric or order-execution state violations |
| Controlled capability | 16 | Staged opportunities and isolated or paired mechanisms |
| Conditional capability | 16 | Rules on encountered opportunities; separate missing opportunity from violation |
| Interaction | 94 | Actual behavior and resource/action chains with dependent prerequisites |
| Emergence | 35 | Population, aggregate social, economic or ecological outcomes |
| Performance | 3 | Scale and runtime/resource budgets |

Examples of mixed or misleading predicates:
- `deaths-explained` is an extinction proxy, not a per-person mortality ledger.
- `people-eat-meat` and `fish-are-caught` use generic eating counts, not proof of
  the particular item's consumption.
- `the-wise-avoid-baneberries` requires zero known-poison meals but can skip on
  too few unlettered meals. A direct known-actor test cannot depend on that
  unrelated exposure denominator.
- `hands-limit-loads` combines post-transfer capacity and, in porters, required
  fixture exercise. Keep the invariant and distinguish fixture coverage.
- `bands-dont-overbuild` compares current living band counts, despite referring
  to peak population in the comment. A band can inherit empty houses after death.

Do not remove these checks. Split mixed predicates into controlled contracts and
separate trajectory observations only in reviewed subsequent changes.

## Reproducibility is not a frozen history

1. **Same build:** same seed, configuration, commands, runtime and step count
   reproduce complete state; save/load/continuation inside the current version
   and deterministic replay are strict requirements. Observers must not change
   outcomes, RNG or state. Keep disabled-switch parity against the appropriate
   unchanged control.
2. **Different builds:** for a deliberate mechanics change, first demonstrate
   an identical initial world and locate the first causal divergence, or explain
   why a deliberately changed initialization must differ. Compare complete
   checkpoints, state invariants and action/event evidence. Do not equate
   historical fingerprint mismatch with same-build nondeterminism. R13's pinned
   reference remains unchanged in this phase; a later deliberate change requires
   explicit review of what it means and how its reference is maintained.
3. **Lost coverage:** N/A, absent supplied opportunities, missing observations,
   crashes, missing shards or missing checks cannot count as success.

## Proposed acceptance policy after shadow validation

The following is a proposal for a separate, reviewed CI policy change, **not an
active change of merge rules**.

- Strict: typecheck/build, relevant unit and real capability fixtures, current
  save/load, same-build deterministic replay, disabled-switch compatibility,
  legal state, actual resource accounting, capacity, required permissions and
  actionable UI refusals. An observed violation or missing required fixture
  blocks. Preserve the existing complete job/artifact proof contract.
- Conditional rules: prove positive and negative cases using supplied
  prerequisites, and audit the actual violations when opportunities occur.
  No opportunity means unmeasured, never proof of a functioning rule.
- Interaction and emergence: retain exact historical comparisons and the
  measurements. Don't demand that the same society still hunts, domesticates,
  marries or fights the same amount after a fix. Use paired current-master
  comparisons, cause-specific events, time at risk (person-ticks or person-days),
  stocks/flows, opportunity-normalized success and action abandonment reasons.
  Keep serious unexplained deterioration, population collapse in intended viable
  environments, and genuine mechanic violations under investigation.
- Performance: compare equivalent workloads and runtime/hardware. Do not replace
  strict technical resource ceilings with a population-balance target.
- For a future exception to a historical transition, require explicit review
  of exact scenario/check/from/to and the exact code under review, reproducible
  evidence links, relevant controlled contract result, and a written causal
  explanation or justified coverage replacement. No blanket category allowlist,
  no auto-repin, no acceptance of missing data, no approval solely because a
  population improved. Changes to implementation invalidate stale approvals.
  A candidate with unexplained new observations stays under review.

## Diagnostic report

Run on existing matrix outputs (no extra scenario execution):

```sh
npm run matrix:classify -- fixtures/matrix-baseline.json matrix-shard.json matrix-details.json fixtures/matrix-check-classification.json matrix-classification.json matrix-classification.md --shard 1/4
```

Without `--shard`, supply all 49 scenarios. The tool validates the full catalog,
scenario/check inventory and the one-to-one join of actual statuses to their
measured details. It distinguishes new failure from lost coverage, inherited
failure and recovery. The JSON retains all observations; Markdown lists changes
and inherited failures. CI uploads both next to existing matrix artifacts.
Valid classification exits zero even with adverse outcomes; invalid/missing
evidence exits two. **The existing baseline:diff still governs the matrix job.**
A valid diagnostic does not establish that the simulation passed.

## Next repair queue (mechanics first)

| Candidate | Direct contract | Evidence still required |
| --- | --- | --- |
| #87 known poison | Knowledgeable NPC must not choose known toxic food for hydration; explicit control and ignorant actor remain distinct | Review actual current-master capability tests; separate roof opportunity and fertility trajectory from toxicity. |
| #88 divisible storage | Exact accepted quantities, conservation, capacity, ownership and reservations on real withdrawals | Reconcile against current master and verify red/green and actual flow; do not dismiss any real conservation violation. |
| #90 hunt overflow | Harvest equals received plus deposited remainder; correct ownership, pile identity and spoilage/save-load | Paired replay around intended first overflow and same-build repeatability; investigate historical changes without repinning by hand. |
| #91 local shelter | A reachable actor can answer a real food/water break rather than select an immediately ending local refuge | Mechanism red/green passes; paired effects measured. Guard only works where direct intake exists; hands-full and other behavioral blockers still require evidence. |
| Physiology | Warmth, recovery, energy conservation, wetness, no invented thirst | Continue adult experimental branches only until physical contracts and autonomous recovery/feeding interactions pass; no tuning to force headcount. |

The #91 paired evidence (run 46745416324) is an example, not acceptance:
farmers 18→24 living, starvation 3→0, exposure deaths 4→2, same-shelter reselections
30,891→16,034; no domestication despite 12 offerings. In the thermal laboratory's
two-year alpha arm, reselections 29,233→14,639 and starvation 4→2, but hands-full
abandonments 2,674→3,149. These distinguish a measured capability improvement
from unresolved action-chain and aggregate outcomes.

A later factorial diagnostic can vary a single mechanic and a documented existing
conflict switch (only if it actually isolates the intended causal intervention).
Compare matched seeds with/without each; if no clean existing switch, use a
separate observational or laboratory intervention with neutral replay checks.
A conflict correlation alone is not proof of a legitimate effect. Audit actual
violence, exposure, mortality and opportunity; preserve normal game rules.
Do not start a new balancing or 100-year cohort campaign until the basic mechanics
are proven. Keep historical artifacts and current-master comparisons separate.
