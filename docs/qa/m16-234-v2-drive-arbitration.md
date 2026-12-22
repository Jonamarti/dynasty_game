# #234 V2 — comparison of drive arbitration (experiment only)

Exact parent `2c9f7da530d30c3b35dc3c13ee4ece5eb45ccb39`. No selected production policy. V1 result:
[lab 50469360808](https://github.com/Jonamarti/dynasty_game/actions/runs/50469360808)
14 scenes, four arms, 4,480 ticks, 2,268 exact boundary comparisons.
661 selected body-refused actions became zero. Only three scenes gained
intake: low-cold hungry (2 units), low-cold thirsty (11 drink ticks),
low-cold both (2 units / 10 drink ticks). Six other staged-intake scenes
still lack the relevant intake; shelter/go_home displaces the original
cycle at high cold, and no-staged-intake still repeats explore/cold.
Do not declare survival solved or infer actual well route from an offer.
[Full CI 50469394832](https://github.com/Jonamarti/dynasty_game/actions/runs/50469394832):
3,117 tests pass + 1 skipped, build, E2E 4/4, runtime 22/24 pass;
2,446 detailed matrix rows exact vs master except speed; 3 strict blocks
and 6 paused inherited, overall red. These suites exercise default legacy,
not the opt-in policy across long cohorts.

## Three hypotheses, same admitted rows and utility

| Mode | Competition | Drive role |
| --- | --- | --- |
| dominant | Legacy strongest viable drive's answers + protected rows | Filter and route commitment |
| eligible_union | Union of answers to **all** existing above-entry-pressure viable drives + protected rows | Orientation for compatible chosen route commitment; utility already includes pressure |
| joint | Entire admitted set, including ordinary/uncertain rows | Same orientation, no hard drive filter |

Use existing actionAnswersDrive and actionsForDrive to validate shared
targets, not a generic action family assumption. Each row retains
identity, score, position, duplicate verbs. A drive without an admitted
answer cannot steer the trip. If none qualifies, all modes retain the
legacy admitted fallback. No new weights, tie margins, threshold, score
normalization, priority, search, rescore or RNG stream. Existing
chooseCommitmentDrive supplies the orientation with its existing draw;
alternative decisions may intentionally diverge in subsequent RNG state.
No change to urgent drinking/food/explore branches, care/defense row
protection, route continuity, commitment breaks or actual execution.
Those branches can still cause displacement, and opening their input
pool can change which branch applies. That is measured, not hidden.

Both variants require explicit body_gate plus an opt-in arbitration mode
on a detailed Brain instance for unrestricted autonomous adults. Default
dominant and all production callers remain untouched. Reapply opt-in
on experimental restore; not new persisted config. Orders, player, minors,
compact/macro remain default. No merging of #49/#91/#228, no physiology.

## Verification and R0

Five focused controls test stable original row identities, duplicate eat
rows, eligible weaker drive, protected care/defense, real-target predicate,
uncertain offers, fallback and eligibility. Trace schema 5 captures actual
arbitration policy, qualifying drives and union-need row membership;
dominant emits null for this extra comparison, not invented provenance.
Run a paired six-arm comparison using the unchanged 14 winter scenes:
exact V1 body-gate observed vs V2 dominant observed, union clean/observed,
joint clean/observed (6,720 ticks, 3,402 exact boundary comparisons).
Compare physical intake, thermal/recovery, stops, branch choices, known
opportunities, and displacement; require preservation of admitted row
membership and clean/observed parity, not a forced ingestion outcome.
These scenes are not sufficient for family/defense/unknown-route coverage.
Additional real controls and full CI with selected opt-in policy are
required before a functional merge. V3 still owns marginal warmth and
cost; AI-03 rest/comfort score scale and the no-admissible-offer/risk policy
remain R0. Compare evidence and seek review before adopting a variant.
