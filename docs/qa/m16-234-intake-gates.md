# #234 V1b — neutral intake availability / arrival contracts

2026-12-19 · stacked on #235, exact parent `0a3bd8fec5bccb25128c2eeaf7a4c651b0ad9cc3`; master remains
516c5084. No utility, target preference, route choice, policy, balance,
config, checkpoint format or version change for valid simulation state.
V1b shares small pure gates between actual owners, not a second Brain.

## V1a evidence before starting

[Winter parity](https://github.com/Jonamarti/dynasty_game/actions/runs/50410002136):
14/14 scenes, all 1,134 paired canonical checkpoint boundaries (2,240 actual
ticks), final actor state and ordinary/max telemetry identical. Exact baseline
516c5084 versus 0a3bd8f; unchanged recipe a79b341.
[Fast](https://github.com/Jonamarti/dynasty_game/actions/runs/50394553222)
375 passed, [full](https://github.com/Jonamarti/dynasty_game/actions/runs/50394594691)
3,090 passed / 1 skipped, build passed, matrix 2,446 rows identical to
[master 49662409845](https://github.com/Jonamarti/dynasty_game/actions/runs/49662409845)
after normalizing only perf-budget speed. Three inherited strict blocks and
six paused transitions remain. E2E 1/4–3/4 passed; 4/4 was cancelled and has
been explicitly retried. [Runtime](https://github.com/Jonamarti/dynasty_game/actions/runs/50394594484)
Node 22/24 and compare passed. No merge or full-gate success claim.

## Scope by phase and authority

| Gate | Decision-time facts | Execution-time facts |
| --- | --- | --- |
| Meal definition / quantity | own pack entry, nutrition positive, known positive stock; an admissible stock is not permission or desire | verify food definition and allowed portion; actual inventory.remove result or prior source debit must be positive; effects still computed only from actual debit |
| Food knowledge / risk | appealOf still owns existing known poison veto and beliefs/preferences; the separate legacy hydration row is not silently reconciled here | consumeFood still permits explicit physical risky food with its real risk draw; no new recipient or poisoning policy |
| Water offer | Brain.findWater still owns visible/remembered sources and existing canTravelTo screen, with operationalWell predicate reused | same fresh shore before finished unruined well; explicit salt route only considers salt; missing source is physical refusal at the current position |
| Water journey | an offer and legacy region/swim screen do not prove a future route | travel still owns movement, blockers, risk and interruption; evaluateWaterArrival runs only after arrival; no global scan added |
| Effect | never inferred from an admissible offer | existing counters, thirst change, salt damage and stops remain in ActionSystem; debit, meal evidence, macros and RNG remain in Macros |

MealPolicy exposes physical definition, positive finite quantity, valid
portion and scoped stock reason. Positive finite quantities are already the
inventory stack/transfer invariant; the hydration reader and bestFoodFor
share it with actual debit. This does not define the recovery of malformed
inventory. WaterPolicy extracts existing 5x5 rounded shore/salt scan and
well containment test. Its immutable source/reason/status result is used
only at actual arrival. Preserve the existing well iteration order, natural
water precedence, explicit salt refusal and drink_at_well counter; no
duplicate scans or new RNG. Brain still uses its existing visibility/memory
and canTravelTo checks and the shared operational-well predicate. The
existing remote real-state screening and absence of complete route/offer
provenance are not fixed here; do not extend this to omniscient evaluation.

## R0 discrepancies and next slices

- `doEat` currently honors a preferred item only when Inventory.has(itemId)
  (at least one whole unit), although bestFoodFor and actual fractional debit
  accept a smaller positive amount. Changing the selected item or fallback
  would change behavior; retain the exact rule and design a separate
  red/green correction after owner review.
- `bestFoodFor/appealOf` rejects known poisonous berries, whereas the separate
  hydration row uses amount/hydration only. Keep both paths unchanged for
  neutral parity; #167 requires a reviewed risk policy, not a new veto.
- `canTravelTo` mixes region/crossing facts with risk estimates; do not report
  a false result as universally physically impossible, or current arrival
  reach as proof of route viability. Wells currently are open to everyone.
- Food outside the actor's own pack (storage/harvest/transfers), exact
  per-offer target/provenance and execution stages, full #170 observation,
  no-admissible-offer handling and V2 arbitration remain outstanding. #232/#233
  stay separate, #49/#91/#228 not merged, #229/#230 untouched.

## Verification

New fast-registered pure/transaction tests cover fractional stock, zero or
invalid portion, absent source after a valid offer, known poison vs physical
food, fresh/salt priority, rounded reach and well completion/damage/position.
Existing #76 actual debit, #165 explicit salt, #182 real isolated hydration,
known-well and ordinary suites remain. Tests with constructed source inputs
do not establish autonomy or future route. Compare exact parent (and
master) before claiming neutral parity, including the same 14-scene lab and
raw matrices, R13, E2E, same-build replay. No new gate, re-pin or bypass.
