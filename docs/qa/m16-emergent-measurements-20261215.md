# M16: manage emergent results without relaxing mechanics

Owner direction, 2026-12-15. Refs #182, #214, #93, #94, #95.

The owner clarified that a correction must preserve the capabilities of the simulation, not a particular emergent history. E.g. if two populations do not spontaneously declare war within a given world run, that fact alone must not prevent a fix to a different mechanic.

## Acceptance

- T1: mandatory prepared opportunities, actual executor and autonomous decisions as applicable; positive and negative controls, actual effects and resource accounting. No missing fixture counted as a pass.
- T2: mandatory integrity, permissions, physical contracts, current-build deterministic replay and save/load, complete CI and matrix artifact coverage. An observed violation remains a blocker.
- T3: emergence and world-sampled frequencies/timing/outcomes, including lost natural opportunities. Keep raw statuses, measured details, frozen history and comparison; they are not a per-PR veto in this phase. N/A is not pass.

Do not turn every interaction into emergence: inspect the actual predicate, separate genuine violations from opportunity counts and install mandatory replacement coverage. Do not waive missing tests or artifacts. No changes to gameplay, RNG, baseline, R13 pins, thresholds, required jobs or check implementation in this slice. Cross-build historical identity is distinct from within-build determinism; a deliberate repair affecting R13 requires separate explicit review, preserving the disabled-switch contract.

## First implemented slice

Four historical interaction measurements are reclassified as emergence, because their actual predicates measure uncontrolled occurrence or proportions, and corresponding prepared capability tests have already landed:

| World observation (unchanged) | Mandatory fixture |
| --- | --- |
| the-watched-intervene | m16-isolated-intervene.test.ts (#215) |
| the-hurt-are-tended | m16-isolated-tend.test.ts (#215) |
| jobs-bias-work | m16-isolated-jobs.test.ts (#217) |
| people-eat-meat | m16-isolated-eat-meat.test.ts (#217) |

The catalogue still contains all 169 checks. This slice changes four classifications (35 to 39 emergence, 94 to 90 interaction), not the status or execution of the historical measurements. Tests assert the replacement files exist and remain registered in the fast suite, and both observed failures and natural lost opportunities are reported without blocking for these four only. Existing strict-mode and coverage tests remain. This is not a proof of carcass conservation or all care/social interactions.

## Second slice: child teaching occurrence (candidate)

- #220 has merged the prepared parent-to-child capability: a real autonomous teaching choice transfers cordage, with no-knowledge, already-known and missing-prerequisite controls. The full `transmission.test.ts` suite independently checks actual teaching, prerequisites, age restrictions and retention into adulthood.
- `children-are-taught` in `tools/simcheck.ts` asks only whether at least one of five or more naturally occurring lessons went to a child; below five or with no known technology it reports N/A. No reachable eligible pupil or actual opportunity is established. Keep the exact check, threshold, raw status and measurement. In #206's reconciled `hunters` run, all four lessons went to children but the world sample was N/A; this is not evidence that teaching is broken.
- Reclassify just this one outcome (39→40 emergence, 90→89 interaction; still 169 checks). Extend the mandatory replacement registration test and exercise both FAIL and N/A for every reclassified ID, with historical-strict mode remaining blocking. General knowledge transmission, animal taming, trials, physical integrity and spatial/performance checks remain strict; the present taming fixture starts after a first meal and is not sufficient coverage for the whole taming chain.
- Do not interpret the change as approval of #206 or any other gameplay PR. Exact head CI and before/after matrix comparison required; no simulation code, thresholds, reference, R13, required jobs or other classifications changed.

## Subsequent work (not implemented here)

- #219/#218/#220 are integrated; inspect each additional predicate before moving it. In particular trials-accumulate has a real positive-world invariant as well as a lost-opportunity case: split it rather than move it wholesale.
- Treat spontaneous war/peace timing as informational once a prepared real declaration/termination contract with appropriate controls is verified. Record absent coverage as a gap, not a pass.
- Split mixed conditional rules (poison knowledge, hidden targets, pregnancy, movement, etc.). Do not waive observed violations.
- Separate a completed low-population scenario from an actual execution/fixture failure; keep population warning and all checks/coverage, investigate missing supplied prerequisites. No lowering thresholds to green a run.
- Review historical R13 references affected by legitimate fixes separately from same-build determinism; no automated re-pin.
- Reconcile #210–#213/#216/#206 against current master and re-evaluate under the revised, tested policy. Maintain integration and emergence reports for later calibration.

The user-approved principle is not blanket approval of each PR or of all 94 interaction checks.
