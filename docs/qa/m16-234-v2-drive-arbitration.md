# #234 V2 — comparison of drive arbitration (experiment only)

Exact parent `2c9f7da530d30c3b35dc3c13ee4ece5eb45ccb39`. No selected production policy. V1 result:
[lab 50469360808](https://github.com/Jonamarti/dynasty_game/actions/runs/50469360808)
14 scenes, four arms, 4,480 ticks, 2,268 exact boundary comparisons.
661 selected body-refused actions became zero. Only three scenes gained
intake: low-cold hungry (2 units), low-cold thirsty (11 drink ticks),
low-cold both (2 units / 10 drink ticks). Seven other staged-intake scenes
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

## Measured V2 results and first V3 boundary

[Pinned lab 50474969703](https://github.com/Jonamarti/dynasty_game/actions/runs/50474969703)
passed all 14 scenes for the three exact within-policy comparisons. The
staged opportunities were seven food and seven water targets across ten scenes.
Counts below come from executed physical effects, not selected verbs.

| Detail | Dominant | Eligible union | Joint |
| --- | ---: | ---: | ---: |
| Scenes with any real intake (of 10) | 3 | 10 | 7 |
| Staged food scenes with a meal | 2/7 | 7/7 | 4/7 |
| Staged water scenes with a drink | 2/7 | 7/7 | 7/7 |
| Meal units / fresh-water ticks | 4 / 21 | 13 / 77 | 7 / 77 |
| Physically protected ticks / sleep recovery ticks | 290 / 43 | 471 / 162 | 471 / 162 |
| Shelter fatigue recovery ticks | 449 | 192 | 192 |

Eligible union is the stronger next **lab control**, not an accepted default.
In thirsty-inside it drinks but protection falls from 80 to 9 ticks and
fatigue relief from about 16 to 0; cold moves from +2.65 relief to −2.
Conversely both-doorway gains both intakes, 48 protected ticks (from 0),
and 31 sleep recovery ticks (from 0). No-staged-intake still hits 80
explore/cold stops in every arm. Shelter fatigue recovery is not proof of
warmth; total protected ticks hide per-scene losses. The comparison does not
cover independent opportunities for care, threat, or unavailable routes.
[#238 full CI](https://github.com/Jonamarti/dynasty_game/actions/runs/50474981714)
is still red in shard 1; unit/build and all E2E jobs passed.

V3 starts by extracting the existing thermal arithmetic from NeedsSystem,
not by changing a score, extending knowledge, or forecasting in Brain.
The detailed body still owns geometry, capacity, warmth sources, wetness,
exposure and mutations. Compare equivalent/better/weaker known protection
using the same physical arithmetic. At cold=100 a clamped meter can hide
an improvement in exposure; measure both exposure and actual trajectory.
Next, compare stay-and-eat/drink versus a known better refuge, an unreachable
or full refuge, and a route of unknown exposure. Do not query authoritative
remote state for NPC decisions, run future ticks inside scoring, equate
home with warmth, or adopt a policy without review.
