# M16 body-energy laboratory (experiment only)

Base: `7589aa9f1b14303fb690bbbae79d5fb5126e9ada`. Owner approved exploration 2026-12-01.
No production source, saves, baseline, seeds, or acceptance threshold edited.

## Pilot results before the physiology experiment

[21 runs](https://github.com/Jonamarti/dynasty_game/actions/runs/46627196793) completed; three paired seeds, 80 days/two normal winters, no predators. Actual founder counts differ from target (families stay together). Totals of three seeds per arm:

| Arm | Founders | Final | Starvation | Exposure | Dehydration |
|---|---:|---:|---:|---:|---:|
| Solo research | 38 | 40 | 0 | 0 | 0 |
| Solo frozen research | 38 | 39 | 0 | 0 | 0 |
| Solo no snow burial | 38 | 35 | 2 | 3 | 0 |
| Solo fewer founders | 20 | 24 | 0 | 0 | 1 |
| Three bands | 38 | 31 | 7 | 1 | 0 |
| Solo hunger -25% | 38 | 37 | 1 | 1 | 0 |
| Solo thirst -25% | 38 | 35 | 5 | 1 | 0 |

All arms retained at least one viable band in each seed; no extinction or below-quarter collapse. No new known tech in frozen research arms. These are exploratory observations, not balance changes. No proof that hunger/thirst rates are too high. Three-band contrast also changes actual household/camp composition. In frozen solo, 48,887 unrestricted hungry decisions were observed, 41,385 with a scored food verb, 40,518 with another raw physical need higher, 25,594 shelter choices when a food verb was scored; repeated observations are not distinct people or causes of death. Need event-level shelter and reach/stock traces; don't infer cold as the only cause or that every scored target is feasible.

## First prototype

Separate subjective appetite from stored usable energy. The unit is today's game nutrition point, not kilograms or calories. Start at five nominal base expenditure days (66 points); cap at twelve, low-condition curve under two days, excessive-body-size pace curve above nine. One uncovered expenditure day of grace, then damage per newly uncovered energy using old single critical need's damage/day scale (14.4). Recovery ceiling falls smoothly to 65, movement multiplier to .75 at zero, or .90 at maximum reserve. These are provisional laboratory coefficients, not agreed final values. No time-based or season-based reserve filling. Actual retained nutrition repays deficit first, then fills bounded reserves; excess explicitly reported. Appetite is still a separate reason to eat, even if reserve is healthy. Activity expenditure is a separate optional arm; hunger drift is unchanged. No hydration changes: current inverse thirst meter already bounds water, so isolate hydration/heat/effort later.

The pure adult ledger does not alter game health, NPC decisions, food inventories, children, pregnancy, nursing, persistence, poisoning, movement, or off-map simulation. Health in the scripted report is only the new deficit damage submodel; no injury, cold, hydration, or recovery. Food schedules are artificial capacity tests, not NPC results or a population model. A zero-assimilation input represents a rejected/fully regurgitated meal; the real adapter must distinguish consumed vs retained nutrition. 16 focused tests cover short fast, conservation, portions, repayment, limits, seasonal demand, tick invariance, and separate physical expenditure. No RNG calls. This branch is never merged.

## Follow-on gates
1. Confirm ledger tests and controlled report. Audit every actual intake path incl. Macro eatFoodUnit (pack, sources, feeding, feasts and off-map) and nursing's direct hunger/thirst path, plus illness; do not infer intake from appetite relief or count diet ledger twice. Explicitly initialize ages/condition, test same-build checkpoint continuation before any live feature.
2. Build disposable real-simulation adapter, energy only, same appetite/needs/AI, with precise active damage cause; compare identical starting checkpoints with adapter off and on. Never undo deaths after a tick. Measure actual energy acquired/spent, debt, hunger and damage, body condition by age and survival. No free energy on save/load or adulthood.
3. Separately test activity expenditure and only then pace/health recovery effects. Preserve current poison, thirst, cold, pregnancy/lactation and macro balance semantics; avoid double penalties.
4. Compare small/large groups across repeated winters, then 20 paired seeds. Include long-term reproduction, water access and household recovery. Separate no-discretionary-social choices and no-hostility arms from resource scarcity. No numerical target changes; seek owner agreement before production implementation.
