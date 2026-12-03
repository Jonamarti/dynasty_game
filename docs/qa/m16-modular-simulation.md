# M16 modular simulation laboratory (#95)

Owner direction, 2026-12-02. Reference master `f5f4ed4a3d9917b833879b1e2d352abfb0c6f413`. Repair core mechanics first; invest in modularity and clean boundaries now, while in alpha. The plan in issue #95 is coordinated with #93, not a replacement for independently tracked defects. No balancing, new decision randomness, or new features of government during this work.

## Design boundary

```text
World, clock, IDs, seeded RNG, ownership/authority, checkpoints
                       |
  physical mechanics: needs, movement, ecology, inventory/production
                       |
  life and cooperation: family, food sharing, shelter, knowledge, care
                       |
  optional modules: exchange, rumor, research, institutions, organized war
````

Arrows indicate build-up of capabilities, not class inheritance or proposed
runtime call order. A module depends only on capabilities it declares; core
mechanics do not depend on advanced institutions to exist. Separate direct
aggression/defense from organized military decisions. Keep basic permission and
resource transfer rules even when political/legal institutions are disabled.
Keep learning from witnessed food and water distinct from spreading stories
about third parties; removing politics is not removing companionship or family.

## Current coupling inventory (initial, not yet exhaustive)

| Owner / entry point | Shared or advanced responsibilities | Extraction or gate |
| --- | --- | --- |
| `Simulation.step` | Physical, daily and social passes share one ordered clock and RNG streams | Preserve order; use narrow contexts; dispatch to cohesive services at existing seams |
| `Brain.score/setup/think` | One action utility table mixes needs, social, trade, research, violence and politics | Register action ownership; gate before expensive target search and before selection; keep ordinary utility behavior for enabled actions |
| `Simulation.order/command`, `ActionSystem.execute` | Explicit, commanded, autonomous, timed and previously committed actions can bypass a UI or scorer | Same policy before RNG/side effects, real refusal and interruption; no second action executor |
| `BandSystem.daily` | Chief/job/raid/coup/tribute/relocation, construction planning, direct work, ownership | Extract logistics and membership/permission from political institutions; preserve order and shares; never turn off the whole class |
| `SocialSystem`, `Conversation`, `Memory` | Working alongside trains skills and eases loneliness; emit records actual events, witness knowledge, relationships; talk can propagate rumors | Retain real observation, care and cooperation. Separate story selection/transmission and advanced prestige effects |
| `KnowledgeSystem.daily` | Research trials, discovery and skill/technology transmission | Separate discovery from applying known technologies, observed survival knowledge, basic recipes and learning |
| `LifeSystem`, `NeedsSystem` | Pregnancy, death, wounds, hunger, thirst and exposure | Core, no advanced-module dependency; prove capabilities without demography target tuning |
| `WorldState`, `ComarcaOffmapRuntime`, compact runtime | Ownership transfer, caravans, off-map stocks, different update paths | Explicitly out of scope in first slice; reject lab profile in world root; port all paths before public full-world toggle |
| checkpoint and UI | Strict config schema and owner restoration; localized reasons; radial/menu, settings | Persist startup policy, reject unknowns, no default schema drift; expose only real supported switches after root support |

## M1 candidate: one real vertical slice

The only registered module in this delivery is `localBarter`: the existing
person-to-person **trade action**, not all debt, merchant, caravan, gift,
resource transfer or research mechanics. Do not create checkboxes for planned
modules until their execution paths are actually separated and tested.

```ts
const normal = new Simulation({ seed: 'alpha' });
const lab = new Simulation({ seed: 'alpha', disabledModules: ['localBarter'] });
```

- `SimulationModules.ts` owns the typed ID, action ownership, dependency
  validation and canonical startup configuration. Empty list means absent
  field, preserving the existing full-profile checkpoint shape. Unknown,
  duplicate, malformed and noncanonical persisted lists are rejected. No
  mutable global policy or new RNG stream; read the simulation's configuration.
- The real scorer filters the action and skips the partner query. Commands and
  orders refuse before authority RNG or side effects. The executor checks before
  action ticks or timers, and stops a disabled already-committed action with a
  translated reason, using the existing stop path. This is not a hot-toggle API.
- The actual old exchange arithmetic moved verbatim (with a null result for
  refusal) into `LocalBarter.exchangeLocalFood`; ActionSystem owns timing, target
  arrival, and the real social event on a successful exchange. Existing valuation,
  capacity behavior, cooldown, and quantity rules are intentionally unchanged.
  Any defects in those rules deserve independent red/green repairs, not stealth
  fixes during extraction. `give/feed/nurse`, storage, physical food consumption
  and other core actions remain enabled. The scope does not prevent learning
  the trade technology yet; research is a separate module.
- Standalone detailed laboratory only; no geographic/off-map/WorldState support,
  no public settings or menu switch. World root rejects disabled active,
  parked, in-transit and caravan party profiles on supported construction/restore
  paths. Current detailed checkpoint retains the disabled list and must restore
  and continue identically in this build. Alpha save migration is not extended.

## M2 candidate: mandatory political dues, not all government

Control: `b74543cfe4090bf008f2a39f0374e94e4117e401` (#104 integrated). The next registered vertical slice in this candidate is `politicalDues` for the standalone detailed motor. The full profile remains the default; no UI checkbox or hot-toggle. This module owns only mandatory `render` (tax/tribute delivery) and the creation and daily maintenance of tributary obligations, not ordinary leadership, government as a whole, personal conflict, treaty/war declarations, resource exchange or redistributive gifts.

- The existing startup policy now also gates non-action entry points via `moduleEnabled`. `Simulation.setTaxRate` and `Simulation.submit` refuse before changes or RNG. Daily `BandPoliticalDues.levyTaxes/payTribute` and `BandDiplomacy.considerDiplomaticSubmission` return before rate, ledger, cooldown, resentment, levy practice, submission/throw-off, or dispatch. The ordinary diplomacy and other daily slots are untouched.
- The existing action policy owns `render` in the order, command, resumed order and execution paths; a committed disabled render stops before either leg moves any goods. A disabled action refusal is not practice of that action. The existing `module_disabled` explanation is reused.
- No new state or dependency in this narrow module: `localBarter` can be off independently. Ordinary `store/take/give/feed/nurse`, building, physical food, voluntary temple contributions, guard/defense, ownership and permission rules stay enabled. War/peace, succession, soldiers, temples, accounting, justice, research, prestige and knowledge of tax technology remain as before; they are not claimed isolated yet. The raw `BandRelations.setStance` data-layer method remains available for fixtures/restore; this is startup-only, not an API to convert arbitrary full-game political state into a reduced profile. WorldState/compact/geographic profiles remain unsupported.
- Eight new focused tests with supplied actual opportunities: canonical independent configuration, public APIs and pre-command RNG, daily levy and submission and tribute bookkeeping, physical two-stage delivery on and ordinary storage/food both arms, committed first and second leg refusal without transfer/practice, and checkpoint continuation with both modules off/root rejection. Existing tests and fast gate plus full CI and pinned runtime still required; no tests executed locally. Do not mark the module validated until the exact SHA is green. No changes to baseline or RNG streams. Alpha version increment for this functional opt-in slice.

## M2 candidate: royal leadership only, not all institutional authority

Depends on the exact combined candidate #109 `b2b79e589ba81ba076468b1211eec8463914f9ad`. `royalLeadership` is an opt-in startup ablation of lifetime royal office, inherited rule and royal coups, including the crown-derived portions of government and authority. The ordinary term, election, chief/household coordination, interpersonal relationships and departures remain; ordinary rebellion, rank/chiefdom, legal institutions, soldiers, temples, research, ordinary capture and kinship/inheritance of household property are not disabled by this slice.

- Keep daily order and the chief map, band timestamps and coup cooldown ledger under their original owners. Pass the startup policy through the existing context: `reignsForLife`, `governs`, `civilisationLacks`, royal observation/succession/coup, diplomatic stance/submission, public declarations/submission, crown-derived serf ownership, Authority.standingOver and its Simulation context. Law-based government continues to qualify; the crown no longer makes a captive a serf when disabled. The physical captive path and law-derived ownership are intentionally unchanged.
- No new action verb or persisted field. Learning or possessing the kingship technology is still possible; it cannot grant these royal powers while disabled. HUD government eligibility uses the same predicate; no public toggle or new screen. Root/compact/geographic profiles remain rejected. No conversion of arbitrary enabled-world checkpoints into reduced profiles, no old-alpha migration.
- Nine focused on/off tests with actual eligible ruler, heir and challenger, coup faction, real public and automatic diplomatic opportunities, capture and crown-derived authority, ordinary election and own-band authority positive controls, derived civilisation and combined same-build checkpoint continuation/root rejection. Registered in fast suite. Full CI and pinned runtime must verify the exact SHA; no local execution. Keep M0/M2 open.
- Code-search returned no hits even for known definitions; direct file review found the production readers above, including the HUD. A complete repository-wide writer/reader audit remains pending; do not claim all political modules isolated.

## Acceptance and evidence

1. Existing trade tests plus eight new tests: policy validation; positive and
   negative real scorer with the same supplied trade and sharing opportunity;
   explicit order/command denial before RNG and continued meal; committed action
   rejection with no transfer or trade event; actual enabled exchange; default
   versus explicit all-enabled complete checkpoint; reduced checkpoint restore
   and continuation; unsupported world-root rejection.
2. Run fast, unit/build, E2E, full 4 matrix shards, all pinned deterministic
   references. Full default must match existing fingerprints, no changes to
   baseline or RNG. Compare same-build and pre/post full-profile checkpoints;
   if parity fails, fix the extraction rather than redefining the reference.
3. Do not infer the basic profile is done from this slice. Later module-specific
   positive controls must actually exercise the feature. Both on and off doing
   nothing is not evidence. Pair same seeds/configurations, record opportunities,
   events, physical stocks and flow, reasons and deaths by cause. Different
   reduced-profile trajectories are intentional; do not compare them to the full
   matrix as if they were the same configuration. Add reduced profile contracts
   in separate tests with clear expected opportunities and reference scope.

## Next slices

M2: split BandSystem daily work without reordering; separate institutional
chores from survival logistics, building placement, family/territorial access.
M3: conversations, direct witness knowledge and gossip separate; keep learning
and care intact. M4: barter/merchant/debt and research separated from production.
M5: organized raiding/diplomacy from interpersonal conflict/defense. M6: only
once enough true switches exist, real survival/family/collective profiles,
headless reproducible commands and eventually a checkbox laboratory. M7: port
compact/offmap, current save/restore and world-root policy; only then expose
supported public profiles. Every slice is a separate reviewable PR; avoid
creating a replacement monolith or changing baseline to hide a regression.

Status at creation: implementation candidate, tests/CI pending; the user-facing
laboratory and all other optional modules remain planned. See #95 and #93.

### M2 — inventario de política en curso

See [the partial inventory of political entry points](m16-band-policy-inventory.md). It distinguishes organized raids, institutional authority and diplomacy from survival logistics, shared verbs and ownership. It is an audit, not an enabled switch or a completed M0/M2 gate.

## M3 candidate: deliberate third-party judgement only

`directedGossip` is a narrow standalone detailed-laboratory startup ablation of `slander` and `praise`, not all hearsay or reputation. It depends on the exact combined extraction candidate #132 (`ed8b53e`); integrate that first. Brain skips signed-memory selection and privacy scoring before the action policy's existing add gate; both subject IDs remain null. Simulation.order/command and the committed executor use the existing shared action ownership guard before authority RNG, movement, timers or emission. No UI or manual-order feature is added: the reviewed ActionCatalog and main entry have no explicit gossip submenu in the current code, and order's public target type does not accept a subject ID. The generic order gate still refuses both verbs when disabled; do not claim new manual functionality.

Ordinary talk (including its existing news incentives and stories), firsthand observation, practical resource/belief learning, death notifications through intermediaries, requested defensive and investigative testimony, physical barter and its regional news, existing reputation and family behavior remain enabled. No global gate on tellStory; no change to default scores, thresholds or selection. Existing actions remain under their original authorities. Seven focused cases (including both committed verbs) supply real on/off opportunities, order/command denial, ordinary talk/learning/death controls, independent config and same-build persistence/root rejection. Full CI and pinned runtime required; no local execution. This is not completion of the full rumor module or M3. No public switch, hot toggle or world-root/compact support.

## M3 candidate: elective ordinary conversation news

`electiveConversationNews` is a separate narrow standalone detailed startup switch, stacked on #133. It suppresses ordinary retelling and matching news incentives for gift/share_food/help/teach/slander/praise/trade/feast stories only. These are reports about deeds, not the actual deeds or cooperation. Preserve theft/trespass/sabotage/assault/murder/threaten/abduction/body_found/amends news so danger, death, property defense and reconciliation can still be communicated through intermediaries. This conservative classification is provisional and explicit, not a claim that all rumor or reputational effects are disabled. Direct praise/slander verbs have their independent switch; explicit testimony and regional trader routes are unchanged. Keep both switches independent.

One exhaustive event-type table provides the identical eligibility predicate to the ordinary story picker and news scorer. The old selection order, salience/confidence floors, once-per-tick scorer scan, story budget and shared tellStory authority are unchanged. Simulation passes the canonical startup configuration to SocialSystem both on creation and restore; no separate saved policy or hot toggle. Talk, companionship, practical knowledge, recipe lessons, firsthand observations, family death effects and direct testimony remain. Six focused cases exercise real SocialSystem and policy controls, strongest eligible news, indirect death, ordinary theft, unchanged direct transmission, and same-build restore/root rejection. Full CI and pinned runtime required; no local execution. No public switch or world-root/compact support, and M3 remains open.

## Composition evidence candidate

The four startup combinations of directedGossip and electiveConversationNews are exercised against the same seed and actual supplied story opportunity, with stronger elective and weaker protective stories. The real scorer and committed talk executor must preserve the separate policy effects and practical learning. With both off, actual answer_call transfers the offender lead and firsthand-derived testimony, give transfers conserved food and eatItem consumes it. Same-build restored continuation must match. These are controlled opportunities, not a population-wide balance claim or proof that all M3 systems are isolated. Six cases registered fast; no local execution. Full exact-head CI and runtime required.

## Composition fixture correction

#133's unit suite failed before the refusal/RNG assertion because its forced negative relationship timestamp reached strict checkpoint validation. Keep the validator unchanged. Scope the synthetic cooldown setup exclusively to the real scorer call and restore the original contact in finally before any action or serialization; the refusal case never creates an invalid timestamp. The combined #135 candidate retains the original #133/#134 commits and must pass all exact-head workflows before integration. No production or reference change.

## Canonical supplied news identities

The second #135 unit failure was the strict cross-record allocator invariant, not a demonstrated production failure. All supplied news entries in the three module suites now reserve their identity through the same simulation's IdSpace; no fixed out-of-space event IDs. Order/command refusal checks validate complete checkpoints and compare execution, identities and roster across rejection. Existing negative cooldown scope remains restricted to the scorer. Full exact-head CI pending; no local execution or production edits.
