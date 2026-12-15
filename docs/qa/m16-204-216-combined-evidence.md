# M16 #204/#216 — paired evidence and combined candidate

## Exact diagnosis, 15 December 2026

[Diagnostic run 49631905254](https://github.com/Jonamarti/dynasty_game/actions/runs/49631905254), exact branch head 2ae62eb2, compared master abe0fbe6 to bone-only d8f0e1e3 in culture (ochre, 9,000 ticks). Clean/observed canonical reports identical within both arms. Counts are actual scored decisions, not unique NPCs.

| Observation | Control | Bone-only |
| --- | ---: | ---: |
| Comfortable knowledgeable adults (score calls) | 6568 | 7318 |
| Spare nutrition | 892 | 662 |
| Nearby eligible target / raw tame offer | 129 | 87 |
| Chosen tame | 113 | 55 |
| Executor hands_full refusal | 106 | 55 |
| Actual meals | 5 | 0 |
| Actual tamed animals | 1 | 0 |

Every selected tame in the previous bone-only culture arm was stopped by hands_full. This is a demonstrated refusal defect, not evidence that recovery mechanically disables taming or that every choice ought to succeed. The same refusal exists in control. Other observed choices and downstream needs outcomes remain visible.

[First-meal diagnostic 49629544156](https://github.com/Jonamarti/dynasty_game/actions/runs/49629544156) separately established first meal from reach 3/3, real approach 2/3, already-fed 3/3, negative controls 6/6 and clean/observed parity in all 15 pairs; approach failure retained. Not a complete ownership-from-wild acceptance test. The four existing #216 fixtures begin with one meal in positive arms and cover eventual ownership, unladen debit, laden execution, no-tech/no-food controls. Do not claim universal approach or exact final laden food conservation.

## Combined candidate (not approved)

Master 06325488 (#136) changed the survival history. Independent bone-only candidate 9c25e2bb is still under exact CI and remains separate in #206. #216 now validates the combination on that exact head: apply only the original doTame ignoreLaden hunk (verified against its original base and current file), retain the exact four-case test blob and all master/bone tests, register the new fixture in fast. Candidate version 0.16.67-alpha. Preserve the previous standalone taming head 1c0bf774 as a parent. No ammo fallback, pursuit, food ranking, score, threshold, RNG, gate or baseline changes. Full matrix comparison against current master and the independent bone candidate, unit/build, E2E and R13 required before any integration. If independent bone lands, this PR reduces naturally to the taming change; if the combination alone works, review the whole combined result, not a bypass of #206. No blanket classification of taming.
