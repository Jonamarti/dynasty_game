# #182 — controlled capability evidence and permanent regressions

## Validated diagnostic evidence (master 54a34ecb)
- Sowing: run [48399567243](https://github.com/Jonamarti/dynasty_game/actions/runs/48399567243), exact lab 49328890. All three eligible opportunities completed autonomous sowing at tick 90 with four grain debited and ~0.035 soil organic decrease. Six negative controls held; nine clean/observed pairs matched canonical state and telemetry. Earlier failure 48398908000 was a setup error: independently spawned transport fauna, now explicitly removed in lab preparation only.
- Child feeding: run [48399797053](https://github.com/Jonamarti/dynasty_game/actions/runs/48399797053), exact lab 9d791551. Three mothers autonomously fed at tick 16, three berries consumed (not added to child pack), hunger 60.88 to 18.88. Six negative controls held; nine clean/observed pairs matched. Real hunger remains active.

The former standalone diagnostic code is now import-safe callable test tooling.
The new regular Vitest suite defines 18 cases and runs each clean and observed,
including same-process replay and actual physical consequences. A positive
missing outcome now fails. Use normal `npm test` or targeted
`npx vitest run src/sim/__tests__/m16-isolated-capabilities.test.ts`.
Not added to fast initially: 36 short worlds with hashes should be measured
before changing its cost contract. No production code, rates, thresholds,
version, baselines, or existing checks altered. Exact PR CI still required.
Same-process parity is a new assertion, not a prior diagnostic result.

## Coverage boundaries
Sowing is on a prepared field with an actor already supplied; origin of a field
project, procurement, seasonal growth, harvest and storage are distinct tests.
Child feeding concerns a weaned three-year-old and food already in hands,
not fetching from pantry, lactation, or long-term infant survival. Neutralized
unrelated needs and startup module ablations are recorded in the helpers;
neither test orders a character, changes the scorer, or writes an outcome.


# #182 — second batch of isolated capability regressions

Diagnostic evidence (before latest random-island founding fix #185):
- Harvest 48400521598: 18/18 executions, 9 matched pairs; 3 ripe + farming and 3 ripe without farming all harvested, 3 immature did not. Actual 208 grain, 60 in hands and 148 on ground, nutrient costs.
- Nursing 48408275919: 24/24 executions, 12 matched pairs. Hungry and thirsty infant held by mother received actual milk; short sated controls no feeding; natural recurrent feeding. Mother hunger rate cost remains higher.
- Defence 48410378522: 24/24 executions, 12 matched pairs. All six actual attacks elicited effective counterattack or retreat; neutral controls held. Hostility without an initial order stays descriptive.
- Construction 48411411134: 24/24 tests, 48 executions, 24 matched pairs. Roof proposal with uncovered need, no redundant shelter when covered; actual completion with materials; missing sticks blocks progress; stale 6-day retirement, progress resets deadline, player-marked sites protected; exact local refunds. Direct planner cadence calls are not a full scheduler test.

These four capabilities now have 57 ordinary Vitest cases (114 engine/policy replays), in addition to the 18 cases previously merged in #186. New same-process parity and current-master validation are required. No historical timing, population or yield amounts are re-pinned. No new fast subset until actual timing is measured.

Reproduction: 48409687696 completed 32 executions; 8/8 worlds with roofs and 33/40 original couples had births, 0/40 without roofs; 1004 shared nights, 861 assigned nights, 338 shared eligible attempts. Retain the exact predeclared cohort and comparisons in repository as explicit `npm run lab:reproduction -- <new-output-directory>`, outside normal CI because 230400 ticks across 32 simulations need separate budgeting. This longer cohort is descriptive, not a calibrated fertility threshold. Re-run after changes to founding/sleep/reproduction; do not tune seeds or fertility to reach 33/40. Existing direct conception and gestation tests remain strict.

Limits: prepared crop, carried infant, actual initial attack stimulus, prepared construction materials and direct planning-policy calls; no assertion of global survival or integrated society outcomes. All source pilots remain documented. Supply still separate: 9/12 first results; 3 pile cases invalid due static index fixture; rerun before promotion. No gameplay or reference changes. Current base b0697ae1a34db94b8aacde0bc925324b3b7dcdb6 includes #185, so verify all these cases on this exact base before integration.

## Construction supply promotion (2026-12-10)

- Exact successful pilot 5b86f623 / run 48420765894: 12/12 cases, 24 replays. Three full natural nodes and three indexed ground deposits complete the prepared lean-to; scarce nodes deliver four of six missing sticks and do no construction work; no-source arms neither deliver nor build. Source debit/pack credit and pack debit/site credit verified. Initial ground-pile failure was an unindexed fixture, not a confirmed gameplay bug; preparation uses Simulation.dropAt with explicit index assertion.
- Promote these 12 cases into ordinary Vitest, retaining all seeds, setup, source and physical transaction assertions. Initial proof predates #185; exact current master validation required. No production, reference, CI policy or version changes. Prepared known project with thatch and four sticks already delivered: not a full planner-to-procurement pipeline.

## Tool manufacture, acquisition and effective use (2026-12-10)

- Pilot 0e82e2e9 / run 48496934095: 21/21 cases, 42 runs, same-build parity. Three handaxe crafts completed in 119 ticks; all nine carried/ground/crafted axe arms felled a mature tree with actual fitted tools. Each output 20 wood = 3 carried + 17 ground, all 180 units conserved. Three same-maker craft-use chains. All nine negative controls held (missing knowledge, missing flint, no axe).
- Promote 21 ordinary Vitest cases, preserve exact conditions/seeds and physical assertions; no historical duration/yield amounts pinned beyond real recipe and tree-yield invariants. No gameplay, CI policy, version or reference changes. Prepared ingredients, skill and site do not prove autonomous ingredient acquisition or knowledge discovery. Separate raw-material acquisition pilot must be understood before promoting its results.

Reconciled with current master 4499bffd (0.16.63-alpha, independent #187 player construction repair); exact prior 21/21 on 3669314 / 48502995949. Re-run all gates, no changes to player construction or historical references.


## Autonomous fishing and usable net knowledge (2026-12-10)

- Exact pilot 7298588a3f9147b9732ebf1f32b9da058d1d482e / [48596788733](https://github.com/Jonamarti/dynasty_game/actions/runs/48596788733), artifact 16429772749: 21/21 cases and 42 real engine replays. All 18 non-depleted cases caught fish; three depleted shoals had no extraction or fishing choice. Every first successful pull yielded 2 units bare, 3 with fishing, 3 with netting knowledge but no net, 5 with both knowledge and a carried net, and 3 with an untrained carried net. Urgent cases consumed two fish directly (hunger 75 to 39 for each observed actor), no inventory creation. The shoals were real indexed shallow-water resources accessible from a dry bank; fishers actually stood in shallows on kipper, and could reach the shoal from the bank on the other two seeds. No assumed requirement to wade on every pull.
- Promote the 21 same-process clean/observed cases on exact master 406d5bd. Remove diagnostic console dumps; preserve the paired independent knowledge/item factor checks in ordinary tests and assert actual non-urgent debit/credit against the available stock, carry room and potential yield. No duration or historical scenario fingerprints pinned. No gameplay, version, gate, reference or RNG changes. Full exact-head CI still required.
- Limits: prepared shoal, prepared knowledge/tool, unrelated needs neutralized and no alternative food sources or regrowth. Does not prove discovering technology, obtaining a net, armed spear-fishing, longer fishing economies, or hunting; those remain separate capabilities.


## Hunting ammunition feasibility (2026-12-10)

- Exact paired pilot [48606382867](https://github.com/Jonamarti/dynasty_game/actions/runs/48606382867), artifact 16435155156, control fa6d9d9f and candidate 38b7f5d5: 24 tests per arm, 96 engine replays total. Six original failures on the explicit missing-ammo refusal assertion; all 18 other/control cases passed. Candidate 24/24. Across the six unloaded-bow arms (with or without a carried spear), 984 refusals became zero and all six prepared opportunities killed the quarry. Armed fallback hits used the fitted spear, bare fallback used no weapon, no arrow debits; loaded-bow, ordinary bare/spear, no-prey, thirst and explicit-order controls held. All observed/clean checkpoint and telemetry pairs matched.
- Scope only the previously selected unloaded carried weapon on unordered non-player hunts, using existing weapon choice and equipment rules; do not extend to new ammunition procurement or adjust risk/hit scores. Manual orders and player-controlled hunting retain the refusal. No global performance/survival inference, no claim of general long-distance hunting success. Broader sling/atlatl and mid-hunt equipment/ammo changes merit additional controls.
- Promote the exact successful code and test assertions, remove diagnostic log output only. Full exact-head CI and R13 verification still required; no re-pin. #203 physical meat conservation is independent and its old autonomous empty-bow negative premise must be explicitly reconciled if both fixes are integrated.

## Autonomous bone recovery (2026-12-11)

- Exact paired hunters trace [48816644571](https://github.com/Jonamarti/dynasty_game/actions/runs/48816644571) confirmed a missing acquisition motive: three adults had six unrestricted opportunities to collect bone from an indexed, visible, permitted same-region pile; no bone pickup was offered or executed. All three bone and two sinew remained in the pile. At the first opportunity the hunter had space for the two missing bone for a needle.
- Experimental red/green run [48818556788](https://github.com/Jonamarti/dynasty_game/actions/runs/48818556788), exact b42230c9: all six intended control failures on the missing pickup offer, 15 control passes and 21/21 candidate passes (42 clean/observed candidate replays). Tests verify actual pile debit, exact inventory credit, subsequent autonomous craft and physical ingredient consumption. Controls cover unknown recipe, already-owned output, insufficient stock/room and urgent thirst. Exact validated Brain blob and assertions promoted to this draft, no experimental workflow included.
- Real hunters scenario: one kill, zero missing-ammo refusals, exact transfer of two bone out of three, one needle crafted; trials-accumulate recovered (three successful trials, one proven design). Bone-chain check remains red because it requires direct harvest counters as well as a real craft, and children-are-taught remains N/A (four lessons, below its five-lesson sample). No gate, telemetry, historical reference or RNG changes. Do not equate missing direct-harvest count with missing physical bone; do not lower the lesson threshold or tune the historical seed. Full candidate verification and resolution of remaining blockers required before integration.
