# M16 matrix check audit — from world thresholds to supplied opportunities (proposal, no gate change)

Date: 2026-12-13. Base: master `3f1ac97f495c97ba5d8c5531fbe7006490553d4f`.
Refs #182/#93/#94/#95. **Status: audit and proposal only.** This document changes
no gate, baseline, fingerprint, threshold or code. Any reclassification needs a
separate reviewed commit after owner approval, in the spirit of #94.

## Why

The scenario matrix mixes three different kinds of assertion behind one
pass/fail per check:

1. **A mechanism contract** (conservation, capacity, permission, knowledge,
   a direct action effect under a supplied opportunity).
2. **An opportunity sample in one world trajectory** (at least 5 lessons, at
   least 5 conceptions, at least one taming, an intervention rate over deeds
   that happened to be witnessed, sightings that happened to occur far away).
   Several of these literally report "too few to say" in their own measurement
   and still count as regressions when a historical pass flips.
3. **A demographic / long-run outcome** (Z people alive after X years, births,
   average needs). These are the existing 35 emergence-layer types, already
   paused under #182 and not blocking.

Owner direction 2026-12-13: a scenario check should verify that its mechanic
holds, and little more. The preferred instrument is the prepared-scene test
already used by #182: neutralise unrelated variables by configuration and
explicit actor/resource preparation (the equivalent of a mock/fixture), then
let the real Brain and executor run. No stubbing of the mechanism under test,
no forced outcomes, no favourable-seed picking.

## Proposed tiers

| Tier | Question it answers | Blocking? | Instrument |
| --- | --- | --- | --- |
| T1 Controlled capability | Does the mechanic hold when the opportunity is supplied? | Yes | Prepared scene, real Brain + executor, positive and negative controls, conservation assertions. Binary/prohibition assertions; stochastic mechanics use predeclared opportunity counts and seeds. |
| T2 Integration invariants | Does a real world stay physically/legal numerically sane while running? | Yes, for invariants only | Any scenario/unit run asserting: no NaN, in-bounds/on-land, regions consistent, no indefinite stall under a live order, fixture actually exercised its scenario (no silent abort). |
| T3 Emergence / outcome dashboard | What does the world look like over years at population scale? | No (report only) | Multi-seed cohorts and matrix measurements, trended over time. Historical comparisons kept, never a per-PR verdict on one seed. |

Rules for rewriting a check in its new tier:

- Replace world-run floors ("at least 5 events in 2 years") with
  opportunity-conditioned assertions: given N supplied opportunities, the
  effect occurred (deterministic mechanics) or occurred at a rate compatible
  with the model over a predeclared N (genuinely stochastic mechanics).
- Prohibitions keep a zero-violation assertion, but only against a stated
  exposure denominator (e.g. meals by unlettered people, targets chosen).
  Below the predeclared minimum exposure the result is `n/a`, not fail.
- Proportions over world samples become T3 measurements unless the denominator
  is supplied (prepared opportunities). One-event margins (4 vs floor 5,
  bucket 10 vs 9.5, 1 unknown target in 4502) are not mechanism evidence.
- Fixture aborts (e.g. `village_with_crafts` ending below its minimum alive)
  stay blocking at T2 until causally attributed: they signal either a real
  adverse integration effect or a scenario that no longer exercises anything.

## Mapping rules used in the appendix

Current classification layers map to primary tiers as follows. The scenario
measurement itself is retained in every case as T2/T3 evidence; the table
names the tier that should carry the verdict.

| Current layer (count) | Primary tier | Rationale |
| --- | --- | --- |
| controlled-capability (16) | T1 | Already staged/supplied fixtures; preserve as-is. |
| conditional-capability (16) | T1 | Prohibitions/eligibility given supplied exposure; two splits noted below. |
| integrity (5) | T2 | Invariants asserted on any run; no population outcome needed. |
| performance (3) | T1 controlled workload | Property/workload tests, not world trajectories (`spatial-hash-spreads` is a SpatialHash property; world clustering is legitimate). |
| interaction (94) | T1 to be decomposed | Behavioural samples "depend on encounter rate" (existing rationale). Each needs a supplied-opportunity version; the world version becomes T2/T3 shadow. |
| emergence (35) | T3 | Already paused under #182; keep as dashboard. |

Two conditional-capability checks need an explicit split rather than a move:

- `the-wise-avoid-baneberries`: T1 = a person who *knows* a plant is poisonous
  does not choose it when a safe alternative is scored (existing poisoning /
  source-food tests; full risk policy is #167). Ignorant exposure in a world
  run is T3 until #167 decides the policy; counting it as a regression of an
  unrelated change conflates exposure with mechanism.
- `people-act-on-what-they-know`: T1 as a prohibition *count* with denominator
  (targets chosen without visibility/memory/communication), not a perfect
  proportion. A 1-in-4502 world sample is a hunt for that one case, not a
  verdict on a gather/rest change.

## Coverage codes (existing tests on master `3f1ac97f`)

389 test files exist under `src/sim/__tests__/`. Codes below were assigned by
searching that suite plus the #182 tooling (`tools/m16-isolated-*.ts`) and
`docs/qa/m16-isolated-capabilities.md`:

- **A** — autonomous prepared-scene test on master (real Brain choice, prepared
  actors/resources, positive + negative controls; the #182 pattern).
- **U** — direct/unit tests for the sub-mechanism exist; no autonomous
  supplied-opportunity version identified.
- **P** — partial: unit coverage for part of the chain, or A/U for one leg of a
  multi-leg scenario check. Provisional where the autonomous leg still needs
  confirming.
- **S** — the staged/supplied scenario fixture itself (controlled layer).
- **G** — gap: no prepared-opportunity test identified; writing one is the
  next step before any gate reclassification of that check.
- **—** — T3 dashboard row; underlying mechanics are covered (or gapped) under
  their own T1 rows.

This audit deliberately does not claim A coverage beyond the seven #182
capabilities documented in `docs/qa/m16-isolated-capability-evidence.md`
(sowing, child feeding, harvest, nursing, defence, construction + supply,
tool chain, fishing, hydration) plus the named prepared tests cited per row.


## Appendix — all 169 checks


### controlled-capability (16)

| Check | Domain | Primary tier | Coverage |
| --- | --- | --- | --- |
| containers-carry-more | Supplied mechanisms | T1 | S |
| darkness-hides | Supplied mechanisms | T1 | S |
| fish-caught-in-water | Staged physical setting | T1 | A |
| garments-wear-and-mend | Supplied mechanisms | T1 | S |
| iron-bloom-becomes-wrought-iron | Supplied mechanisms | T1 | S |
| iron-is-carburised | Supplied mechanisms | T1 | S |
| iron-ore-becomes-bloom | Supplied mechanisms | T1 | S |
| iron-ore-is-mined | Supplied mechanisms | T1 | S |
| iron-tools-cut-the-day | Supplied mechanisms | T1 | S |
| light-lets-work | Staged physical setting | T1 | S |
| nobody-drowns-in-the-shallows | Staged physical setting | T1 | S |
| oxen-turn-the-field | Supplied mechanisms | T1 | S |
| swimmers-cross | Staged physical setting | T1 | S |
| the-clothed-are-warmer | Supplied mechanisms | T1 | S |
| walls-hold | Staged physical setting | T1 | S |
| world-has-land | World generation | T1 | S |

### conditional-capability (16)

| Check | Domain | Primary tier | Coverage |
| --- | --- | --- | --- |
| building-starts-small | Explicit rules on encountered events | T1 supplied | P |
| civilisation-is-derived | Explicit rules on encountered events | T1 supplied | P |
| conception-needs-a-roof | Explicit rules on encountered events | T1 supplied | A |
| continental-sea-is-avoided | Salt water refusal | T1 supplied | A |
| discovery-is-situated | Explicit rules on encountered events | T1 supplied | P |
| fruit-comes-and-goes-with-the-season | Explicit rules on encountered events | T1 supplied | P |
| hands-limit-loads | Explicit rules on encountered events | T1 supplied | A |
| nobody-drinks-the-sea | Salt water refusal | T1 supplied | A |
| nobody-walled-in | Movement and access | T1 supplied | P |
| paths-are-found | Movement and access | T1 supplied | P |
| people-act-on-what-they-know | Explicit rules on encountered events | T1 supplied | P |
| the-law-is-the-same-for-all | Explicit rules on encountered events | T1 supplied | P |
| the-pregnant-are-spared | Explicit rules on encountered events | T1 supplied | P |
| the-wise-avoid-baneberries | Explicit rules on encountered events | T1 supplied | P |
| walkers-do-not-grind | Movement and access | T1 supplied | P |
| water-follows-the-trench | Explicit rules on encountered events | T1 supplied | P |

### integrity (5)

| Check | Domain | Primary tier | Coverage |
| --- | --- | --- | --- |
| nobody-stalls-under-orders | Order execution | T2 invariant | P/INV |
| no-nan | State and geometry | T2 invariant | INV |
| people-in-bounds | State and geometry | T2 invariant | INV |
| people-on-land | State and geometry | T2 invariant | INV |
| regions-stay-true | State and geometry | T2 invariant | INV |

### performance (3)

| Check | Domain | Primary tier | Coverage |
| --- | --- | --- | --- |
| perf-budget | Performance and size budgets | T1 workload | P |
| population-bounded | Performance and size budgets | T1 workload | P |
| spatial-hash-spreads | Performance and size budgets | T1 workload | P |

### interaction (94)

| Check | Domain | Primary tier | Coverage |
| --- | --- | --- | --- |
| a-hunted-out-land-stays-empty | Animals and ecology mechanisms | T1 decompose | P |
| animals-are-tamed | Animals and ecology mechanisms | T1 decompose | G |
| animals-flee | Animals and ecology mechanisms | T1 decompose | P |
| animals-move | Animals and ecology mechanisms | T1 decompose | P |
| bands-set-traps | Production and resource chains | T1 decompose | P |
| beds-are-slept-in | Warmth, sleep, treatment | T1 decompose | P |
| beer-answers-loneliness | Learning and social response mechanisms | T1 decompose | G |
| bodies-are-found | Institution mechanisms | T1 decompose | P |
| builds-take-trips | Production and resource chains | T1 decompose | A |
| captives-are-taken | Institution mechanisms | T1 decompose | P |
| children-are-taught | Learning and social response mechanisms | T1 decompose | P |
| clothes-are-worn | Warmth, sleep, treatment | T1 decompose | P |
| compost-answers-exhaustion | Production and resource chains | T1 decompose | G |
| continental-fords-are-used | Travel, knowledge and route choice | T1 decompose | P |
| continental-water-is-used | Food and water intake | T1 decompose | P |
| cooking-spreads | Production and resource chains | T1 decompose | P |
| crafting-is-interruptible | Production and resource chains | T1 decompose | P |
| crafts-happen-at-stations | Production and resource chains | T1 decompose | P |
| cravings-steer-the-diet | Food and water intake | T1 decompose | P |
| drinking-is-paced | Food and water intake | T1 decompose | P |
| earthworks-are-dug | Production and resource chains | T1 decompose | P |
| events-witnessed | Learning and social response mechanisms | T1 decompose | P |
| feasts-gather-the-band | Institution mechanisms | T1 decompose | P |
| fields-are-sown-and-reaped | Production and resource chains | T1 decompose | P (A sowing; harvest leg partial) |
| fire-keeps-wolves-off | Warmth, sleep, treatment | T1 decompose | G |
| fish-are-caught | Food and water intake | T1 decompose | A |
| food-spoils | Production and resource chains | T1 decompose | P |
| food-work-continues | Food and water intake | T1 decompose | P |
| foraging-bites | Food and water intake | T1 decompose | P |
| forest-is-used | Production and resource chains | T1 decompose | P |
| furniture-is-placed | Production and resource chains | T1 decompose | P |
| governments-declare-war-and-peace | Institution mechanisms | T1 decompose | P |
| heads-direct-work | Learning and social response mechanisms | T1 decompose | P |
| herds-breed-and-are-culled | Production and resource chains | T1 decompose | P |
| herds-follow-the-grass | Animals and ecology mechanisms | T1 decompose | P |
| hills-see-farther | Travel, knowledge and route choice | T1 decompose | G (sighting units only) |
| hunts-succeed-and-fail | Animals and ecology mechanisms | T1 decompose | P |
| jobs-bias-work | Learning and social response mechanisms | T1 decompose | G |
| kills-are-butchered-for-bone | Production and resource chains | T1 decompose | P |
| kin-are-defended | Learning and social response mechanisms | T1 decompose | A |
| kings-reign-for-life | Institution mechanisms | T1 decompose | P |
| knowledge-is-passed-on | Learning and social response mechanisms | T1 decompose | P |
| materials-delivered | Production and resource chains | T1 decompose | A |
| metal-is-cast | Production and resource chains | T1 decompose | P |
| milk-is-drawn-and-drunk | Food and water intake | T1 decompose | G |
| murders-are-solved | Institution mechanisms | T1 decompose | P |
| music-answers-loneliness | Learning and social response mechanisms | T1 decompose | G |
| opinions-diverge | Learning and social response mechanisms | T1 decompose | P |
| orchards-are-planted | Production and resource chains | T1 decompose | P |
| ore-becomes-metal | Production and resource chains | T1 decompose | P |
| people-drink | Food and water intake | T1 decompose | A |
| people-eat | Food and water intake | T1 decompose | P |
| people-eat-meat | Food and water intake | T1 decompose | P |
| people-harvest | Food and water intake | T1 decompose | A |
| people-talk | Learning and social response mechanisms | T1 decompose | P |
| pots-reach-a-granary | Production and resource chains | T1 decompose | G |
| predators-hunt | Animals and ecology mechanisms | T1 decompose | P |
| preserved-food-lasts | Production and resource chains | T1 decompose | P |
| raids-are-organised | Institution mechanisms | T1 decompose | P |
| raw-meat-sickens | Food and water intake | T1 decompose | P |
| records-are-cut | Learning and social response mechanisms | T1 decompose | P |
| rivers-are-crossed | Travel, knowledge and route choice | T1 decompose | P |
| roast-wins | Food and water intake | T1 decompose | P |
| rumor-propagates | Learning and social response mechanisms | T1 decompose | P |
| serfs-are-owned | Institution mechanisms | T1 decompose | P |
| shelter-answers-cold | Warmth, sleep, treatment | T1 decompose | P |
| sleep-mood-uses-quality-and-cold | Warmth, sleep, treatment | T1 decompose | P |
| sleep-restores | Warmth, sleep, treatment | T1 decompose | P |
| sleep-security-reads-all-terms | Warmth, sleep, treatment | T1 decompose | P |
| slopes-slow | Travel, knowledge and route choice | T1 decompose | P |
| soil-is-drawn-down | Production and resource chains | T1 decompose | P |
| soldiers-are-kept | Institution mechanisms | T1 decompose | P |
| stale-memories-cost | Travel, knowledge and route choice | T1 decompose | P |
| stores-keep-food-better-than-packs | Production and resource chains | T1 decompose | P |
| taxes-reach-the-temple | Institution mechanisms | T1 decompose | P |
| the-beaten-pay-tribute | Institution mechanisms | T1 decompose | P |
| the-hearth-warms | Warmth, sleep, treatment | T1 decompose | P |
| the-hurt-are-tended | Warmth, sleep, treatment | T1 decompose | G (observer only, PR #201 lab) |
| the-ledger-remembers | Institution mechanisms | T1 decompose | P |
| the-map-grows | Travel, knowledge and route choice | T1 decompose | P |
| the-struck-respond | Learning and social response mechanisms | T1 decompose | P |
| the-temple-gathers | Institution mechanisms | T1 decompose | G |
| the-watched-intervene | Learning and social response mechanisms | T1 decompose | G (observer only, PR #201 lab) |
| the-young-run-to-their-own | Learning and social response mechanisms | T1 decompose | G |
| torches-are-carried | Warmth, sleep, treatment | T1 decompose | P |
| traps-catch | Production and resource chains | T1 decompose | P |
| trials-accumulate | Learning and social response mechanisms | T1 decompose | P |
| upbringing-follows-culture | Learning and social response mechanisms | T1 decompose | G |
| wells-are-drawn-from | Food and water intake | T1 decompose | P |
| wool-is-sheared-and-woven | Production and resource chains | T1 decompose | P |
| word-of-food-travels | Travel, knowledge and route choice | T1 decompose | P |
| work-runs-in-stretches | Production and resource chains | T1 decompose | P |
| wounds-fester-untended | Warmth, sleep, treatment | T1 decompose | P |
| wrongs-reach-the-chief | Learning and social response mechanisms | T1 decompose | P |

### emergence (35)

| Check | Domain | Primary tier | Coverage |
| --- | --- | --- | --- |
| ai-uses-many-actions | Social, economic and cultural outcomes | T3 dashboard | — |
| bands-decide-to-build | Social, economic and cultural outcomes | T3 dashboard | — |
| bands-dont-overbuild | Social, economic and cultural outcomes | T3 dashboard | — |
| bands-have-chiefs | Social, economic and cultural outcomes | T3 dashboard | — |
| bands-take-sides | Social, economic and cultural outcomes | T3 dashboard | — |
| camps-move-when-the-land-fails | Social, economic and cultural outcomes | T3 dashboard | — |
| children-are-not-struck | Social, economic and cultural outcomes | T3 dashboard | — |
| children-keep-close | Population, aggregate needs, family life | T3 dashboard | — |
| deaths-explained | Population, aggregate needs, family life | T3 dashboard | — |
| families-exist | Population, aggregate needs, family life | T3 dashboard | — |
| forest-persists | Environment and resource stocks | T3 dashboard | — |
| generations-turn-over | Population, aggregate needs, family life | T3 dashboard | — |
| gossip-is-aimed | Social, economic and cultural outcomes | T3 dashboard | — |
| health-holds-up | Population, aggregate needs, family life | T3 dashboard | — |
| ideas-are-conceived | Social, economic and cultural outcomes | T3 dashboard | — |
| ideas-become-tech | Social, economic and cultural outcomes | T3 dashboard | — |
| kin-outrank-strangers | Social, economic and cultural outcomes | T3 dashboard | — |
| knowledge-is-found | Social, economic and cultural outcomes | T3 dashboard | — |
| moods-move-choices | Social, economic and cultural outcomes | T3 dashboard | — |
| needs-not-pinned | Population, aggregate needs, family life | T3 dashboard | — |
| nights-are-slept | Population, aggregate needs, family life | T3 dashboard | — |
| nights-are-spent-at-home | Population, aggregate needs, family life | T3 dashboard | — |
| peace-within-bands | Social, economic and cultural outcomes | T3 dashboard | — |
| peoples-drift-apart | Social, economic and cultural outcomes | T3 dashboard | — |
| people-survive | Population, aggregate needs, family life | T3 dashboard | — |
| pictures-are-painted | Social, economic and cultural outcomes | T3 dashboard | — |
| population-persists | Population, aggregate needs, family life | T3 dashboard | — |
| projects-find-backers | Social, economic and cultural outcomes | T3 dashboard | — |
| rebellion-is-rare-but-happens | Social, economic and cultural outcomes | T3 dashboard | — |
| research-is-social | Social, economic and cultural outcomes | T3 dashboard | — |
| sparks-are-various | Social, economic and cultural outcomes | T3 dashboard | — |
| sub-webs-are-climbed | Social, economic and cultural outcomes | T3 dashboard | — |
| techs-are-refined | Social, economic and cultural outcomes | T3 dashboard | — |
| the-tree-is-climbed | Social, economic and cultural outcomes | T3 dashboard | — |
| violence-concentrates | Social, economic and cultural outcomes | T3 dashboard | — |

## Priority gaps — prepared tests to write before any reclassification

Ordered by how often the check currently blocks real candidates. Each item is
a T1 test in the #182 pattern (prepared actors/resources, real Brain +
executor, positive + negative controls, physical outcome asserted), not a
world-run threshold.

| Check | Prepared opportunity (positive) | Negative control | Why it blocks today |
| --- | --- | --- | --- |
| `the-watched-intervene` | Property deed by an offender, owner + eligible adult witness present, no pressing need | No witness / no eligible adult | 0 interventions vs 5% floor in #203/#188/#180 candidates; #201 lab shows raw offers exist (18) while selections collapse (1) — needs a selection-level fixture, then a competing-priority variant |
| `the-hurt-are-tended` | Hurt patient (bleeding/worsening), knowledgeable healer with herbs in reach | No herb knowledge / no herbs / sated patient | Pass→`n/a` in #206/#211 and stewards in #201 (candidate herb-holder ticks 0 vs 45159 control); lab observer exists, permanent fixture does not |
| `kills-are-butchered-for-bone` | Hunter who knows bone working kills/carries to a full pack; bone+sinew remainders on ground; needle recipe missing bone | Unknown bone working (nothing stripped) | Chain measurement counts only direct `harvest_*` telemetry, missing ground pickup (tool was crafted in #206 while check failed); fix measurement to actual item transfers, assert ground→pack→craft chain |
| `animals-are-tamed` | Wild animal, person offering food repeatedly from safe range | No food / animal fleeing | 0 came round with 0–9 meals offered in #203/#188/#206 worlds; encounter-rate sample, no prepared feeding→taming progression test |
| `children-are-taught` | Knowledgeable adult + child in range, child lacks a teachable item | Child already knows / no adult in range | Fails at 4 lessons vs floor 5 in three candidates; transmission units exist, no autonomous lesson fixture |
| `hills-see-farther` | Stranger at distance beyond base radius from elevated observer | Same distance from low ground | 0 sightings beyond radius in most candidate worlds because strangers are rarely encountered far away; sighting geometry itself is unit-testable today |
| `jobs-bias-work` | Job holder and non-holder with the job's task available | No job assigned | 0 job ticks / tiny samples flip it in #210/#212; needs holder-vs-other opportunity fixture |
| `trials-accumulate` | Conceived design with materials available for ≥1 trial | No materials / design already proven | "Nothing proven" in four candidates means the world sampled zero research trials; trial→prove→retry is unit-covered, autonomous accumulation is not |
| `people-eat-meat` | Kill made with room to carry; meat eaten by hunter/bandmate | No kill / meat inaccessible | "No meat entered the world" in #198/#188 trajectories; chain covers hunt (PR #210/#206 branches) + eating separately, no single prepared chain on master |
| `the-wise-avoid-baneberries` (T1 leg) | Person who knows baneberry is poisonous, safe berries also scored | Ignorant person (policy #167 — no assertion until decided) | Large ignorant-exposure counts in #211 are a #167 interaction, not gather-capacity evidence; the knowers-avoid leg needs its prepared test kept and cited |
| `people-act-on-what-they-know` (denominator) | Actors with/without visibility, memory or reports of each target kind | — | Fails on 1–17 unknown hunt targets per 1000–4500 choices; convert to a violation count with exposure denominator and hunt the specific cases |
| `conception-needs-a-roof` | Eligible couple, private completed roof, supplies (exists: `conception-roof.test`, reproduction cohort) | No roof / no partner / spacing | Already A-covered; world-run floor (5) is the only reason it blocks #210/#211 — cite the A test and move the world row to T3 |
| `spatial-hash-spreads` | SpatialHash property: insert clustered items, query cost/bucket bound (exists: `spatial.test`) | — | World bucket 10/19 vs 9.5 threshold in #206 is genuine same-band clustering (diagnosed, no corruption); belongs to controlled workload, not a hunt change |

Remaining G rows (`beer/music-answers-loneliness`, `fire-keeps-wolves-off`,
`compost-answers-exhaustion`, `milk-is-drawn-and-drunk`, `pots-reach-a-granary`,
`the-temple-gathers`, `the-young-run-to-their-own`, `upbringing-follows-culture`)
follow the same pattern: one prepared opportunity each, written when a
candidate actually needs that check reclassified — not speculatively for all
169 up front.

## How the current candidates map under this audit

| Candidate | Blocking rows by proposed tier | Interpretation |
| --- | --- | --- |
| #203 / PR #210 | 11 T1-decompose (all opportunity/sample), 9 T3 | No T1 contract failure measured; focal conservation passes. Main remaining item is the R13 re-pin decision, with first divergence already ledger-attributed to intended kills. |
| #204 / PR #206 | 4 T1-decompose + 1 performance-T1 + 1 T3 (plus the bone measurement artefact) | All discussable if the bone-chain measurement is fixed honestly (item transfers, not telemetry proxy). R13 intact. |
| #198 / PR #211 | 33 blocking incl. large-exposure `the-wise-avoid-baneberries` (183 meals) and `walkers-do-not-grind`, 28 T3 | Not waivable wholesale: the baneberry exposure is a real #167 interaction to analyse, and movement grinding has a T1 leg to check. Keep blocked pending that analysis. |
| #188 / PR #212 | T2 fixture abort (`village_with_crafts` 10<12) + 13 T1-decompose/T3 | Unit/R13 green is necessary but not sufficient: attribute the abort (caregiver diversion vs trajectory) with a competing-priority T1/T2 fixture before any reclassification. |
| #180 / PR #213 | T2 fixture abort (11<12) + 28 mostly T1-decompose, 26 T3 | Same abort discipline as #212, plus trace the R13 first divergence on the current head (rest-filtered choice) before discussing any pin. |
| #200 / PR #201 | 3 blocking rows | Lab evidence now localises stewards to herb holding/power (0 ticks) and scribes to offer→selection conversion (18→1); both are T1 fixture questions, listed above. |

## Recommended sequence (no code/gate changes in this audit)

1. Write the T1 fixtures for `the-watched-intervene` and `the-hurt-are-tended`
   (observer code from the #201 lab already measures the opportunities; turn
   it into assertions), then `children-are-taught` and `animals-are-tamed`.
2. Fix the `kills-are-butchered-for-bone` measurement to actual item
   transfers (direct carry + ground pickup + consumption), in its own
   reviewed change — not as part of a gameplay PR.
3. Attribute the two `village_with_crafts` aborts (#212/#213 heads) with
   competing-priority fixtures before treating them as trajectory noise.
4. Only then propose, in a separate #94-style PR for owner approval: move
   world-run versions of T1-decomposed checks to shadow/T3, keep T1 fixtures
   and T2 invariants blocking, and decide R13 re-pins per candidate with
   first-divergence evidence attached.
5. Re-run the full matrix for measurement continuity after any such move;
   historical bytes and fingerprints change only by that reviewed decision.
