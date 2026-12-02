# Architecture

Current contracts reviewed 2026-10-16 (M15 closeout work; calibration remains open).
No runtime dependencies, Vite + a 2D canvas.

## Layout

```
src/
  sim/          PURE simulation. No DOM, no renderer imports, no Math.random.
    core/       Simulation, World, TimeManager, RNG, SpatialHash, Telemetry,
                Config, Progress
    entities/   Person, Household, Tree, ResourceNode, Building, Animal,
                Item/Inventory, ItemPile, Recipe, Inscription
    ai/         Brain (utility scorer), ActionCatalog (every verb, and when)
    social/     Events + norms, Memory, Relationships, SocialSystem, Authority,
                Conversation (the four rungs a conversation can be),
                Knowledge (what one person can tell about another)
    knowledge/  Tech definitions and eras
    systems/    Needs, Movement, Action, Life, Forest, Band, Knowledge,
                Wildlife, Founding
  render/       Canvas 2D renderer, Camera, Floaters
  ui/           Hud, RadialMenu, EntityPicker, NewGame, Succession
  data/         Name syllables
tools/          simcheck (library) + headless / scenarios / seeds / why (CLIs);
                demographic cohort observer for seeded calibration
e2e/            Playwright smoke tests and screenshot tour
```

## Modular simulation laboratory — 2026-12-02

Owner decision #95: separate core mechanics from advanced institutions and
social systems without changing the shipped default. See [module contract and
migration order](qa/m16-modular-simulation.md). The first vertical slice is
local barter, with typed startup configuration, scoring/entry/execution gates
and isolated exchange logic; world-root and compact profiles are not yet
ported. Keep shared physical rules and single-owner execution authority.

## Current integration boundary — 2026-10-16

The active map runs detailed people, including other bands; only their polling
cadence changes. Camera position and fog never transfer authority. `WorldState`
owns the active local motor and world allocator. Its frontier coordinator parks
the departed comarca as an inert checkpoint, advances the named residents through
`ComarcaOffmapRuntime`, and materialises them at the global date before return.
There is no second live `Simulation.step()` behind the active map. Physical food
is withdrawn from finite node stocks, inventories, stores and piles before need
relief; shared IDs, kin, streams and partial-day plans survive the transition.
See [off-map runtime](m15_phase34_offmap_runtime.md) and
[travel](m15_phase34_travel.md).

This adapter and the detached `CompactBandRuntime` foundation are distinct. The
adapter's 25% adult harvest budget, equal allocations and two-day reserve are
explicit design rules, not measured correspondence. Autonomous farming/crafting
outside the map and annual `lod-matches-detail` remain open. The new
`tools/compact-food-cohort.ts` measures actual detailed production by scenario,
seed and day/season; it supplies observations rather than fitted coefficients.
See [production observation](m15_production_cohort_20261016.md).

Conception accepts the existing shared-roof sleep sample and the implemented
private-rest sample: resting adults in a finished shelter qualify only when
nobody except their spouse is awake there. Sleeping occupants do not remove
privacy. `roofOverPrivateRest` and `shareTheHearth` own this rule; older
sleep-only diagnostic figures below predate that implementation.

Autonomous attacks abandon an unconscious target with a localized stop reason;
the scorer also excludes that target until consciousness returns. An explicit
attack order retains player control. Autonomous notices remain restricted to
the selected known NPC. The `answered` proxy and its target are unchanged; this
fix does not establish how many historical unanswered blows involved a knockout.
See [response contract](m15_attack_response_20261016.md).

The dated implementation and verification notes below retain their historical
figures. A green short mechanism fixture does not establish population balance,
annual compact correspondence or completion of M15.

## M15 field equipment and preservation — 2026-10-12

Torches are physical hand-held items; the light reader samples active flames
through the shared spatial query, and the renderer consumes the resulting
light field without writing simulation state. A lit torch has finite fuel and
may be recovered from a nearby pile by an eligible NPC. See
[`m15_phase12d_torches.md`](m15_phase12d_torches.md).

Clothing is represented by owned `GarmentUnit` rows, not only item counts.
Equipment references one exact unit; transfers, storage, death, inheritance,
checkpoint and traveller staging preserve its condition and repair progress.
Wear and repair progress live on the unit. Manual and autonomous mending use
the same interruptible action and bank progress there; autonomous work uses
materials already carried and does not fetch supplies. Pocket capacity is
derived from owned garments in canonical worn slots. See
[`m15_garment_condition_design.md`](m15_garment_condition_design.md).

Preservation recipes produce physical foods with item-specific durability.
Winter-meal telemetry reads actual `eatenToday` increments and classifies the
food against the live recipe catalog. The focused test proves both attribution
of a real winter meal and its removal when preservation recipes are absent.
The autonomous `salters` check now passes its single applicable mechanism
check and records one preserved winter meal in five sampled meals. The
ordinary-appeal telemetry still records zero preserved choices because it
does not include the winter-reserve scorer; this is not evidence of an economy
improvement. `needs.spoilRate` remains at its default and phase 15c is not
activated. See [`m15_phase15d_salters.md`](m15_phase15d_salters.md) and
[`m15_calibration.md`](m15_calibration.md).

Phase 41 has completed the requested single-seed `sim:check:all` matrix as
well as earlier 20-seed cohorts. Mechanism scenarios for nights, salters,
tailors, homes, iron production, frontier, food news, conflicts and shallows
pass; many general survival, needs, social and discovery checks still fail
across the calibrated scenarios. No balance parameters were changed from this
matrix. M15 remains open; calibration figures and verification failures are
tracked in
[`m15_calibration.md`](m15_calibration.md) and [`bugs.md`](bugs.md).

The 2026-10-13 rerun on `0.15.127-alpha` also exited 1: nights, salters,
tailors, homes, all six iron scenarios, frontier, food news, conflicts and
shallows passed; the broader scenarios still report diet, sleep, mood,
survival, social, discovery, band, technology and wildlife failures. The
scenario-by-scenario record is in [`bugs.md`](bugs.md).

The 2026-10-13 `century` cohort (20 seeds × 40,000 steps, `0.15.126-alpha`)
measured 45.6% mean survival, `recovered` 0/42 censored episodes, `answered`
83.3% (35/42), and `firemaking` in 4/20 seeds. This is an unpaired diagnostic
sample, not a before/after comparison; it changed no balance settings. The
full unit suite was also rerun at `.127`: 2,243 passed, five failed and one
was skipped across 307 files. The same known failures remain in four files
(compact correspondence, food telemetry determinism, social knowledge
dispersion, and two polity cases); no new failure was attributed to the
phase-17 renderer change. The current `homes` sim check passes 7/7. See
[`m15_calibration.md`](m15_calibration.md) and [`bugs.md`](bugs.md).

## Simulation LOD — revised owner decision, 2026-10-08

Every person inside the active map remains detailed; other bands may think less
frequently. Camera and fog do not select simulation authority. Compact bands
belong outside the active map. The revised order and transition invariants are
in [m15_simulation_lod.md](m15_simulation_lod.md), section 0; it supersedes the
older vision-radius design below that section.

`compact/CompactBandRuntime.ts` implements the detached step-1c band engine.
It advances the same named people through shared NeedsSystem and LifeSystem,
with finite per-person food/water quotas, actual-day food settlement, and
seasonal PeopleKnowledge assigned to living practitioners. Dead people remain
in the canonical archive; births retain kin, household and stable ID allocation.
`CompactBandProduction` shares one comarca's source ceilings across bands.
`CompactBandFarming` uses real Crop/Soil; finite grain becomes food only through
`CompactBandProcessing` and the existing groats recipe. Daily work across food,
fields and milling cannot exceed the living adults' available ticks.

The composed JSON snapshot owns roster/streams, canonical archives, kin/homes,
IDs, life/knowledge ledgers, food/intake, fields/soil, milling progress and the
pending day. Initial ownership starts at a daily boundary; subsequent saves
may be at any tick. Clock/needs/demographic settings and seed must match after
restore. External land, water, buildings, measured intake model and deterministic
policy functions are supplied by the coordinator; they must be equivalent on
restore. Food potential is not a worker yield and no harvest rate is inferred.
`CompactFoodRateWatch` supplies short, opt-in observations without RNG draws;
its current single-seed sample is not seasonal forecasting calibration.

Simulation does not call this detached engine directly. The phase-34 adapter
described above performs off-map authority transfer and return materialisation
using the shared compact body/life foundations; detached runtime policies must
not also run on a roster owned by that adapter or detailed Simulation.
The final correspondence gate remains open (step 4), with inherited measured
failures recorded separately. See [m15_compact_band.md](m15_compact_band.md).
Phase 28 now has inert JSON graph snapshots in `persistence/EntityRecords.ts`.
They preserve entity-owned state, class methods and internal aliases without
constructors, ID allocation or RNG draws; the known belief callback is rebound
to the hydrated person. They do not register people, transfer authority or
compress simulation work. External relationships now have separate versioned
JSON codecs in `persistence/SocialRecords.ts`, preserving directed opinions and
band standing/stances with independent storage and Map order. `RosterRecords`
now composes these codecs at one capture tick, validates membership and returns
canonical arrays/maps. It preserves the full retained person archive separately
from the active list, including a dead player awaiting succession. Live loading
now uses the factory described below; the compact scheduler remains pending;
see [m15_phase28_records.md](m15_phase28_records.md).

`RNG` and `TimeManager` also have independent v1 JSON checkpoints: RNG hydration
does not expand a seed or draw from a parent, and the clock retains its own
calendar. `ExecutionRecord` v1 composes that clock and the 15 retained RNG
locations into an independent bank, preserving shared stream identities. Tests
walk the real Simulation object graph to detect omissions. Schedule ledgers now
have a separate codec and are applied by the factory. See
[m15_phase28_execution.md](m15_phase28_execution.md) and
[m15_phase28_streams.md](m15_phase28_streams.md).

`WorldTerrainRecord` v1 restores independent tile/soil arrays and functioning
World/Soil prototypes without generation. Soil fertility shares World's canonical
array; topology and historical shoreline caches survive terrain edits. It covers
terrain only; world objects have their own codec, composed by the live loader. See
[m15_phase28_world.md](m15_phase28_world.md).

Geographic terrain now uses `WorldTerrainRecord` v2 for local water kinds and
river/lake surfaces. `river` is appended as biome 6; the classic island retains
v1 and potable seas. Carved channels, fords, depression lakes and slope springs
are generated independently of Simulation streams. Shared global river nodes
connect bends and confluences; tile projection and outlet-distance ford phases
make equal-resolution crops agree with the whole map. Flooded trenches inherit
their source's kind and surface; depth and rendering share that local surface.
See [m15_phase30_water.md](m15_phase30_water.md).

M16, seguimiento del autor 2026-10-22: una fuente física de agua dulce basta
para aceptar un inicio. Las comarcas húmedas tienen un punto de surgencia en
coordenadas mundiales, representado a resolución local en las capas habituales
de agua, superficie y lecho; recortar un mapa no inventa otra fuente;
el umbral de humedad incluye los bosques templados y continentales. El relleno
de zanjas sólo atraviesa suelo excavado, sin invadir riberas naturales bajo la
cota de un tramo alto del río. La nieve diaria usa la temperatura estacional de
`TimeManager.dailyTemperature`, compartida con `dailyGrowth`, para no tratar la
temperatura mínima de medianoche como la temperatura del día entero.

Food hydration is shared through `hydrationOf`: fruit keeps its existing
policy, while milk hydrates continental terrain only. Geographic AI spends
carried hydrating food before asking/exploring for an absent water source;
the classic scorer retains its seeded choices. Geographic fish reserve one
spot per available shallow-water class when the quota permits, using the
existing dedicated stream. Cohort observers remain outside simulation state:
river occupancy is not a bank crossing, and net fish-stock decline is not
an exact harvest count.

`WorldObjectRecord` v1 now captures the seven ordered entity collections and
their canonical ID maps in one graph, including nested building state. It shares
`GraphRecords` with the existing entity codecs; explicit class tags survive
minification. A supplied roster binds corpse references to canonical people.
Hydration does not register objects or rebuild spatial hashes; see
[m15_phase28_objects.md](m15_phase28_objects.md).

`LedgerRecord` v2 retains tick and day, player/succession, notices, permissions,
cases, sightings and social events, plus band deliberation cooldowns and fractional
wildlife births. It also preserves technology/temple caches and record claims
between daily refreshes: recomputing them early can change the next decision.
Canonical people are supplied by the roster. Held keyboard intent, route budgets
and reconstructible scratch/spatial indexes are excluded. The live factory applies
the ledgers; see [m15_phase28_ledgers.md](m15_phase28_ledgers.md).

The 2026-10-04 v2 ledger also retains the daily sabotage candidate snapshot.
Its membership can intentionally lag behind buildings completed or ruined
within a day, so reconstruction from current buildings changes the next AI
decision. Hydration resolves its ordered IDs against canonical buildings;
v1 is rejected because it cannot restore that historical membership.

`CheckpointRecord` v1 composes all these detached pieces, complete configuration
and IdSpace v2 at one tick/day. It checks cross-record calendar/rules, allocation
coverage, group reservations and canonical person/culture/chief identities.
Hydration returns one detached state graph, with no running Simulation or
authority transfer. The live factory rebinds systems and indexes without world
generation; see
[m15_phase28_checkpoint.md](m15_phase28_checkpoint.md).

`Simulation.fromCheckpointRecord(input)` is the independent-world loading entry.
It hydrates fresh state, then enters a module-private construction branch before
seed expansion, forks or spawning. Field initializers provide empty scratch and
helpers; the factory applies canonical collections, RNG aliases, schedule ledgers
and rebuilds every spatial index. Normal and restored worlds share the social
callback wiring. Tests compare complete JSON checkpoints after banked work,
birth at a daily boundary and succession, and detect an omitted daily cache.
JSON normalizes negative zero; no other state is excluded from that comparison.
This makes an independent world with its own allocator. See
[m15_phase28_loader.md](m15_phase28_loader.md).

`parkForTransfer()` revokes the source and returns an opaque in-memory handle;
`Simulation.resumeTransfer(handle)` consumes it only after successful hydration.
`transferAuthority()` reconstructs atomically and restores source authority on
failure. Runtime WeakMaps track leases and reject duplicate/reentrant resume.
The destination keeps the exact shared IdSpace object, including reservations
made by other worlds while parked. Simulation mutation APIs, retained founding
callbacks and the bound SocialSystem reject retired owners before side effects;
entity arguments must belong to the canonical local graph. Raw public objects
are not frozen, and explicit allocator reservations remain permitted by design.
This foundation transfers a whole local motor; per-person LOD transitions and
the save/load UI remain future work. See
[m15_phase28_authority.md](m15_phase28_authority.md).

`Simulation.ids` owns the ten entity/event allocation namespaces. Creation
passes this `IdSpace` explicitly to entities and systems; the optional second
Simulation constructor argument shares it between local simulations. The JSON
checkpoint validates all counters and restores monotonically. Births take a
factory from their own `LifeContext`, so constructing another world cannot
replace newborn identity, calendar or learning settings. Standalone constructors
keep legacy counters for fixtures/tools; entities inserted into a simulation
must use its allocator. Band/herd namespaces now share the same allocator,
reserving historical preferences or deterministic free IDs on collision.
Its v2 checkpoint retains occupied group IDs, including departed herds; v1 is
explicitly rejected because it has no group history. Band colour follows the
public outcast flag, rather than an ID range. The live loader restores this
allocator independently. See [m15_phase28_ids.md](m15_phase28_ids.md) and
[m15_phase28_groups.md](m15_phase28_groups.md).

`tools/profile-systems.ts` wraps methods only inside its profiling browser and
compares whole-state hashes against unprofiled worlds, including RNG. It measures
the current all-detailed loop over fixed synchronous steps, with presentation
stopped; inclusive methods overlap. Call counters inside/outside the player's
effective vision describe existing remote detail, not LOD activation. Conditions
and incomplete coverage are in [m15_profile_systems.md](m15_profile_systems.md).

## The rules that hold it together

`tools/world-bench.ts` measures a synthetic seasonal workload over Earth-region
records using the planned level-two data shape, real technology requirement
lists and retained derived RNG states. `world:bench` reports setup/run process
memory, serialized bytes and cost amortized with the actual game calendar.
Population and technology do not evolve in this fixture: it is a provisional
baseline, not an upper bound or an implementation of PeopleSim/LOD. The final
gate remains open; see [m15_phase29_bench.md](m15_phase29_bench.md).

**Water depth and traversability share thresholds.** `World.depthAt` reads the
current heightfield below the water surface. Water under `wadeDepth` belongs to
the walking components and shores; walking there takes 0.4 of normal speed and
refreshes the person's wet timer. Dry ground and a lit hearth let it expire;
wetness adds chill. The HUD explains this through the existing condition
knowledge gate. `swimRegion` and Pathfinder's mode connect land through swim-depth
water at cost six. Actors share cargo/safety gates; physical immersion drives
needs and deterministic drowning. Terrain checkpoints
retain both component graphs and their invalidation state. See
[m15_phase27_wading.md](m15_phase27_wading.md) and
[m15_phase27d_swimming.md](m15_phase27d_swimming.md).

`world/WorldGeography.ts` is the pure geographic facade for classic, random and
Earth maps. Source-specific profiles keep normalized random relief separate
from absolute/sea-relative Earth metres. Real comarca queries interpolate
height and retain regional climate/water/feature provenance; they do not resolve
local rivers or generate terrain. Classic mode has no macro map and marks its
unknown geography explicitly. See [m15_phase29_geography.md](m15_phase29_geography.md).

The browser now creates its classic local motor through `WorldState`, which
holds the geographic mode, an IdSpace and the current Simulation. Rebuilding
before character creation replaces the whole root and keeps the existing UI
bindings. Starting seeds and streams are unchanged; headless tools still
construct standalone Simulation. The root also accepts an explicit geographic
patch, including populated starts with explicit freshwater. `LocalGeography` samples continuous
profiles before World builds its shore/region/prominence/soil/grass caches.
Earth heights retain metres relative to the atlas sea level; random relief has
an explicit separate scale. Regional grain/flint gates filter local placement
on independent, derived seed streams. Separate spatial shore hashes route AI
drinking, water memories and camps to fresh water. A player may explicitly order
salt water, with a harmful menu label and a visible interruption. The browser still
offers classic play only. `WorldStateRecord` now wraps the local checkpoint with
immutable starting placement and independent macro geography. Random maps retain
their canonical seed and grid dimensions; Earth embeds its raster and entry for
offline restoration. The loader rejects attaching a populated classic checkpoint
to geography without explicit water arrays; populated geographic roots round-trip.
See [m15_phase30_water.md](m15_phase30_water.md) and
[m15_phase29_root_records.md](m15_phase29_root_records.md).
The root does not yet create global peoples or
abandoned-comarca ledgers. See
[m15_phase29_local_generation.md](m15_phase29_local_generation.md).

The Earth builder normalizes NOAA's 0–360° source longitudes into the same
−180–180° grid used by profiles, Beck climate, Natural Earth and resource flags.
Both committed binaries were regenerated from original cached inputs after the
inspection fixture exposed the previous 180° mismatch. Source gradient and
real-location regressions guard that alignment; see
[m15_phase29_atlas_alignment.md](m15_phase29_atlas_alignment.md).

**Work animation is presentational.** `render/WorkAnimation.ts` reads active
harvest timers, valid node/tree targets and the shared `ARRIVAL_RADIUS`; movement
takes priority. Four `g0`–`g3` poses advance from `workedTicks` plus the render
accumulator fraction, so pause freezes the gesture without storing an animation
clock in the simulation or consuming RNG. Gathering hides a carried weapon while
the hand is working. Digging additionally uses `d0`–`d3` at a reached, valid tile
with its held tool; its browser regression starts from a real order and checks
pause, interruption and unchanged work/terrain during rendering. Other work
families keep their existing poses. See [m15_dig_animation.md](m15_dig_animation.md).

Felling uses `c0`–`c3` while a reached standing tree holds real chop progress.
Its selector follows the banked trunk ledger instead of a harvest countdown,
and hides the swing during a positive setup timer. All three work families share
the bounded simulation fraction. See [m15_chop_animation.md](m15_chop_animation.md).

Crafting uses `m0`–`m3` for an observed active recipe, at its completed station
when required. Its selector never reads private knowledge or inventory; the
executor owns those requirements. It shares the same clock and hides a packed
weapon during hand manipulation. See [m15_craft_animation.md](m15_craft_animation.md).

**Earthmoving has one tool selector.** `core/Earth.ts` chooses the strongest
usable carried digging tool through `techPower`: sticks without a technique,
an antler pick with bone working, and a wooden spade with carpentry. The
catalogue, order validation, executor and held sprite ask that same selector.
Missing tools and unfamiliar tools have separate visible refusal reasons.
Work remains banked in `World.offset`; acceleration changes lift time, never
the amount of earth moved or the safe depth of a player order.

**Cached art pays for visible pixels.** `ArtAtlas.sprite()` unions the selected
manifest cell bounds, preserving integer offsets, a one-pixel sampling margin,
the original cell clipping and west mirroring. Runtime `drawPerson()` keeps the
old logical 96-pixel origin while drawing one trimmed cached canvas. `compose()`
expands a full cell for tools/exports only. Shared `PixelCache` applies LRU and
budgets of 24 MiB/4,096 entries for figures and 8 MiB/6,000 entries for tinted
layers. `cacheStats` counts RGBA pixels, hits, misses and evictions; these bytes
exclude browser/GPU overhead. Asset sheets are shared and already deduplicate
identical source drawings, independent of NPC population.

**Animal animation events are observations.** Activity pictures read
`lastMealAt`, `lastAttackAt` and `lastRunAt`, written at real simulation events.
No decision, RNG draw or food yield may depend on them. `AnimalAnimation`
follows the world clock and interpolated distance, including north/south
movement. Species keep their idle scale across trimmed poses and share the
same atlas; no animal gets a composed canvas cache. Sleep pictures are prepared
art, with no AI sleep routine yet. Inactivity cannot stand in for an action.

The final-world harness independently recomputes connected components through
`tools/regions.ts`. `regions-stay-true` compares partitions rather than raw
labels and verifies each region's own size, including stale entries. The
earthmoving property tests share this audit; its fault-injection tests prove
it detects an unrepaired bridge cut. This O(tiles) audit runs after a scenario,
never inside the simulation tick, and consumes no RNG or simulation state.

**The State hangs off the chief's own head** (M15 block IX, `social/Polity.ts`).
A temple is the band's largest granary *if its chief* knows redistribution; the
levy, the soldiers' pay, the written ledger, the law and the crown each read the
chief's own `techPower`. Nothing about a government is stored on the band except
the levy's chosen rate and the declared stances in `BandRelations`, so a State
lapses the day its chief is replaced by somebody who never learned to run one,
and a civilisation (`civilisationLacks`) is derived fresh on every call. Only a
government (`governs`: `law_code` or `kingship`) can declare war, make peace or
take a tributary. Everything the bands do with it is decided in `BandSystem`
deterministically: its `rng` is the forest's, and the block adds no draw there.

These are not style preferences. Each one is load-bearing, and each was learned
by breaking it.

**The simulation never imports the renderer.** `src/sim/` is data and logic; the
renderer reads it and never writes back. That is what lets `tools/simcheck.ts`
run exactly the code the browser runs, thirty times faster than real time.

**Nothing calls `Math.random()`.** Every draw comes from a seeded `RNG`, and
subsystems take *forked* streams so that adding a draw in one system does not
shift every later draw in another. A determinism test asserts two runs of one
seed are byte-identical after 500 steps.

> **The fork order in `Simulation`'s constructor is part of the seed contract.**
> New streams are *appended*, never inserted. `wildlifeRng` was added after
> `knowledgeRng` for exactly this reason. Inserting one above another silently
> invalidates every saved seed in the project.

**Every proximity query goes through a spatial hash.** `peopleHash`,
`nodeHash`, `treeHash`, `pileHash`, `shoreHash`, `animalHash`,
`inscriptionHash`. The predecessor
project scanned all entities for every "nearest X" question, which made
per-step cost quadratic in population. `SpatialHash` is checked against brute
force in the tests, because an index that returns a *different* answer than the
naive scan is worse than no index at all.

NPC scavenging of edible food uses `pileHash`, stores the selected item and pile
as the `pickup` target, and collects through `ActionSystem` after walking there.
Construction-material pickup also follows ownership and need. Automatic fitting
uses a separate three-tick setup counter at work, rechecks possession/arms and
reports interruptions through the existing stop/abandon path. In the enabled
branch, chop/hunt modifiers read fitted tools rather than a spare in inventory;
the progress bar follows the same axe denominator. Rendering reads visible hand
slots and static item kinds, without inspecting private technique or inventory
to choose a silhouette. `carry.autoEquipTools=false` is the unchanged legacy
ablation. Occupation-tool pickup and manual slot controls remain pending; see
[m15_tool_equipment.md](m15_tool_equipment.md).

**Knowledge is held by people, not by a civilisation.** There is no global tech
tree and no unlock. `Simulation.knownTech` is recomputed daily from the
**adults** alive, so a technology leaves the world when its last holder dies
with nothing anywhere having to remember to take it away.

> Adults, since phase 4, because children can now be taught and can pick things
> up by watching. What a child holds is real and personal and they keep it — but
> it is latent: they cannot pass it on, and the world does not count on it until
> they are grown. Two concrete reasons beyond the story. The era fraction
> divides holders by adults, so children in the numerator alone could put it
> over one; and `knownTech` gates the build menu, so a band would otherwise
> raise a granary because somebody's daughter watched a pot being fired.

**Writing is the one exception, bought on purpose.** `Simulation.recordedTech`
is what a society could *get back*; `knownTech` is what it can presently *do*.
They come apart exactly when a band loses its last holder of something and still
has the stone. It is not free: materials, a long job, stone that cannot be
moved, later forms that perish — and **a record is inert to anyone who cannot
read**, which is what makes literacy the thing worth having and the death of the
last reader worse than the death of the last potter. See
`entities/Inscription.ts`.

> Not every record gives the same thing back. `InscriptionDef.fidelity` splits
> `instruction` forms — stone, clay — which hand a reader the finished design,
> from `reminder` — `ochre` — which only sparks a `conceived` idea, insight
> zero: the picture shows that something was done, not how. `recordedTech`
> counts strictly `instruction` records, because a spark is not something a
> society can be said to hold in reserve; `Simulation.rememberedTech` is the
> other half.

> Every effect a technology has goes through `techPower(person, tech)` in
> `knowledge/Tech.ts` rather than through `knownTech.has(...)` at the point of
> use. There were six such call sites and each would have had to learn
> separately about prototypes and refinement; one function learns instead.
>
> `techPower` returns three things, not two: 0, `PROTOTYPE_POWER` while the
> design is built but untested, and `1 + level × REFINEMENT_STEP` once proven.
> **It is pure and must stay pure** — the renderer, the HUD and the action
> catalogue all call it, so a draw from an `RNG` in there would make what the
> world does depend on how often it was looked at. That is why the roll that
> proves or breaks a prototype happens once a day in `KnowledgeSystem` rather
> than at the point of use.

**Ideas are held by people too, and are lost the same way.** `Person.ideas` and
`Person.techLevel` are per-person state with no global counterpart, so a
half-finished design dies with the person who was half-finishing it, and a
refinement somebody spent years on is not transferred by teaching — what you are
shown is the plain version. Refinement lives on the *knower* rather than the
object: a fine axe handed to a novice is just an axe. That is a deliberate trade
for keeping per-unit quality out of `Inventory`'s stacks, which are a plain
id-to-count map that nearly everything relies on being one.

**Discovery is situated, and `requires` is not `sparks`.** Since M6b phase 2 the
tree is a web. `TechDef.requires` is the scaffolding you must already have to
*understand* a thing; it gates teaching, observation and conception alike and is
what keeps the graph acyclic. `TechDef.sparks` is the set of situations that
make it *occur to you*, and gates conception only. Each is a whole situation —
what you know, what is in your hands, what you have been doing, what you feel,
what is underfoot, what you saw, what season it is — and each technology has
several, which is where the web comes from. See `knowledge/Synthesis.ts`.

> A spark naming an ingredient that does not exist would be a technology nobody
> could ever conceive of, passing every other test in the suite — the same shape
> of defect as `requiresTech: 'carpentry'`. `synthesis.test.ts` checks every
> item, action, biome, need, season and deed id named in the table, and checks
> that every node has at least one route built out of things an ordinary day
> supplies.

**No technology ships inert, and neither does anything it gates.** A node may
not enter `TECHS` without an entry in `TECH_EFFECTS` saying what it does and
where that is read, and `tech.test.ts` fails the build otherwise.

> The rule was not enough on its own. `pottery`'s declared effect was the
> granary — and the granary asked for six `pottery`, which nothing in the world
> could produce, while no band ever planned one in the first place. It passed
> `techs-have-effects` and did nothing. Two more tests close that gap: every
> material in `BUILDINGS` must be something the world can actually make, and
> every recipe's output must be something that is either worth carrying or asked
> for by a building. **`BandSystem.planBuildings` also asks what its own members
> can raise** rather than choosing from hardcoded ids, which is what makes a
> gated design something the simulation can reach and not only the player. This is a reaction to a real pattern: `farming` gated
a whole era while doing nothing on the ground, `clothing` and `cordage` unlocked
nothing, and the longhouse sat behind a `requiresTech` naming a technology that
did not exist, which made it unbuildable for its entire existence without
anything noticing.

**The player is not omniscient.** Everything the inspector shows is filtered
through `sim/social/Knowledge.ts`. This now extends to the entity picker and to
the tech web: a bubble for a stranger says "a man", never their name, and the
web opened on a stranger shows the veil and not one node. A UI that reads out a
stranger's private state hands the player exactly the god's-eye view the
simulation is built to withhold, and a map of somebody's *mind* is the easiest
possible way to do it.

**Property is attention, not an invisible wall.** `social/Property.ts` is the
single answer to whether somebody may use a building: their own band always
may; a rival may while no living owner is within sight of it; an owner who can
see can stop them. The scorer, catalogue, executor and direct inventory action
all ask it. Foreign use emits a social deed (`theft` for taking,
`trespass` for other use, `sabotage` for wrecking — M11 phase 11b), because
ownership that nobody can witness or tell a story about is only a hidden
permission flag. `sabotage` is the one verb that must refuse a target
`mayUse` calls `ours`: every other property verb reads `ours` as "no offence,
proceed", which is exactly wrong for a deliberately hostile act, so the
refusal is checked explicitly rather than left to the shared helper. Scorer-
side candidates also need `World.sameRegion`: same-band ownership used to
guarantee that accidentally, and allowing foreign buildings exposed
impossible walks across water.

**A building's `durability`** is the structural half of the same idea —
`progress` measures how much has been built, `durability` how much is still
standing, and the two are deliberately never the same number. Null until
`addWork` completes the building and forever null on anything with no fabric
to knock down (`Building.isStructure`), so `sabotage`'s target check and the
UI's condition bar can both tell "not yet built" apart from "wrecked" without
a separate flag. A ruin is inert everywhere its `def` claims it is not — no
shelter, no water, no fresh storage — routed through one choke point,
`storageFree`, rather than scattered `!ruined` checks; repair answers `build`
on an already-complete site rather than getting a verb of its own.

> Overlays live on `document.body`, never inside `#hud`, which rebuilds its
> subtree every frame. The z-index ladder is radial 20, picker 21, techweb 30,
> newgame/succession 40. Each needs `[hidden] { display: none; }` — see
> `AGENTS.md`; the project has made that mistake four times now.
>
> A panel that redraws every frame also detaches whatever the cursor is over
> before a hover can land on it. `TechWeb` keeps a digest of what is on screen
> and redraws only when it changes; anything else that updates in place will
> need the same.

**Every long action gets an interruption check, and the line it checks is not
flat.** `ActionSystem.interruption` is the only thing that can reach a committed
worker, because a committed person does not re-plan. Omitting it has produced the
two worst bugs in this project's history — woodcutters who chopped through to a
hundred thirst, and builders a chief had ordered onto a hut who worked through a
winter until they died. `doHunt` calls it, and any new long action must too.
`doSleep` and `doRest` use `wakeReason`: it reuses danger/family interruptions
with pack and work-need gates disabled, then checks urgent hunger and thirst.
A full pack is not a reason to stop sleeping. The check runs while approaching
the roof too, so a committed journey cannot hide an urgent need.

> **The base limits are low because a need parks at whatever line stops it.**
> Work continues right up to the limit and ends there, so `Config.needs.workLimits`
> is also where the population's average hunger and thirst settle. An early build
> put them near the lethal line and a healthy band was carrying 82 thirst inside
> a fortnight. Raising them is therefore not a way to make people work longer;
> it is a way to make everyone permanently hungrier.
>
> `ActionSystem.workLimit` is how work gets to continue without moving that
> average, by making the exceptions *per job* rather than raising the line for
> everybody. **A job is not interrupted by the need it is answering** — picking
> berries is how you stop being hungry — decided per node rather than per verb,
> since `forage` is berries at one bush and flint at the next. A pull that is
> nearly done finishes, which is the far half of the berries-versus-flint
> asymmetry `bugs.md` recorded as untunable. Work the player ordered gets a
> little more rope. Everything else still stops where it always did.
>
> **`pressedByNeed` asks the same function**, because the scorer has to know
> where the line is before it starts a long job. An action that checks its
> interruption *during* one long pull rather than *between* short ones will
> otherwise be started by somebody already over the line, stopped on the next
> tick, and chosen again — 786 abandoned attempts per finished axe when crafting
> had this shape, and eleven and a half thousand broken-off chases when `hunt`
> turned out to have it too.

> **A long job must bank its progress somewhere.** The interruption check is
> not the only ceiling: a novice picks up thirty-five points of thirst in four
> hundred ticks, so any single uninterrupted pull longer than that restarts for
> ever and never completes. Carving a stone is twelve hundred, and the first
> version of it spent forty-five thousand ticks producing nothing. Work
> accumulates on the record the way it accumulates on a building site. Shrinking
> the job until it fits only moves the line.
>
> `doCraft` was found without an interruption check at all in pass A, having
> gone the whole life of the project unreachable for 258 ticks at a time. It also showed the other half
> of the rule: **an action that is one long pull rather than a run of short ones
> needs the scorer to know where the line is.** Every other long action checks
> *between* cycles, so it never begins on the wrong side of a threshold; a craft
> checks *during*, so `Brain` would start one for somebody a point over the
> limit, watch them stop on the next tick, and choose it again. The thresholds
> live in `Config.needs.workLimits` and are asked for through `workLimit` and
> `pressedByNeed` rather than copied, because two copies of them would drift.

**Needs are not all alike, and thirst answers to effort.** Hunger, fatigue and
company climb at a flat rate; cold is a function of the season and what is over
your head; and thirst is a function of what you are *doing*, through `EXERTION`
in `NeedsSystem` and a heat term read off the same `time.temperature` that drives
cold. Before that a person asleep in a hut in February got thirsty at exactly the
rate of one felling a tree in July. Hunger is deliberately still flat: the food
economy is the most fragile thing in this world, and giving two needs the same
treatment at once would have put two changes inside one measurement.

**If the simulation stops something, the UI says why.** `interruption()` and
`abandon()` between them carry thirty-odd reasons; they reach the player through
`ActionContext.onStopped` → `Simulation.interruptions` → a floater and the
panel. Before this they were telemetry counters only, and an order simply
stopped. Research added five of its own — nothing on your mind, nothing came of
it, not ready to build, a partner who knows nothing about it, a partner who will
not discuss it — plus a second queue, `Simulation.insights`, for the other half
of the same duty: saying that somebody *did* work something out.

**One `step()` is one simulation step.** No hidden amplification, so the step
budgets in the harness mean what they say.

**Carrying is bounded by hands and fitted containers.** `Person.inventory`
remains the count of everything carried, while `Carry.ts` checks the item
class, hand limit, and equipped container slots. Recipes and pickups fit a
container into its slot; if an older transfer puts too much into somebody's
inventory, `Simulation.step()` drops the excess at their feet rather than
destroying it. A meal eaten at the bush or tree never enters inventory, so it
must not remove a second carried unit. With full hands and food in sight, the
AI can store a stack of unequipped material to free room while retaining its
carried food. Feeding a dependent child delivers nourishment directly; adding
it to the child's already-full inventory would only drop it at their feet.
`Config.carry.legacyPack` still changes `Carry`'s capacity calculation, but
`Person.carryCapacity` and `isLaden` remain hand-based, so this flag is not a
whole-simulation comparison with the old pack.

## The AI is a utility scorer

Each person, on their own staggered think tick, scores every candidate action
and takes the best:

```
score = needUrgency² × opportunity(distance, skill) × personality × commitment
```

A state machine encodes *transitions*, which explode combinatorially. A utility
score encodes *desire*, which composes: adding theft means adding one scorer,
not auditing every transition. It is also inspectable — the HUD and
`npm run why` show the same table.

The scorer now carries about two dozen terms. Two things to know before adding
another:

- **Coefficients are calibrated against each other, not in isolation.** The
  courtship gate `opinion > 5` was written when the in-group bias was 10; when
  M6a lowered that bias to 6 the gate started sitting exactly on it. (It turned
  out not to be what suppressed courtship — see [bugs.md](bugs.md) — but the
  coupling is real and there are more like it.)
- **Proximity usually decides.** Berry bushes outnumber animals six to one, so
  they are always nearer. `hunt` scored nothing at all until its coefficient
  was raised to nine, because distance settled every comparison before the
  needs did. `ai-uses-many-actions` is the tripwire for the opposite failure.

## Systems, in the order `step()` runs them

1. `time.advance()` and `rebuildHashes()` — people and animals move every step,
   so their indices are rebuilt every step; trees and piles only when changed.
2. Resource regrowth, coarse-grained: every 20 steps at 20× the rate.
3. `WildlifeSystem.update` — herds drift, graze and bolt.
4. `NeedsSystem.update` — needs climb, cold bites, critical needs cost health.
5. Once a day: social upkeep, forest growth, band decisions, knowledge,
   era recount, life cycle (aging, conception, birth, mortality).
6. Per person: `Brain.think` (staggered, and skipped while committed) then
   `ActionSystem.execute`.
7. `cleanupDead` — estates settle, households pass, succession is offered.

## What M6c and the winter pass added

- **Every reason reaches the player.** `ActionContext.onStopped` →
  `Simulation.interruptions` → a floater and the panel's action line. Twenty-odd
  reasons in `interruption()` and `abandon()` used to be telemetry counters only.
- **`Person.resume`**: an order broken off for a need is set aside and picked
  back up once the person is comfortable, so a long job and a short one behave
  the same from the player's side.
- **Sleep has its own need thresholds**, while reusing danger/family interruptions
  without the work list's pack gate.
- **`workProgressOf`** (`sim/core/Progress.ts`), shared by the renderer and the
  panel, covering all three ways work is measured.
- **The larder gate**, which was the single biggest change to the world's health
  in this project's history: mean survival across ten seeds 40% → 59%.

## What M6a added

- **Founding families** (`systems/Founding.ts`). The world opens with three
  tribes of married couples, their children, and the occasional widowed parent
  or unmarried sibling — not thirty unrelated adults in households of one.
  `linkFamily` and `inheritTraits` are shared with birth so a founding sibling
  and a born sibling cannot end up with different kinship edges.
- **Animals** (`entities/Animal.ts`, `systems/WildlifeSystem.ts`). The `game`
  resource node is gone. Deer, boar and hares move in herds, notice hunters at
  a radius the `track` skill shrinks, bolt as a herd, and tire — persistence
  hunting is what makes a chase finishable at all, since a fresh deer is faster
  than any person.
- **Sleep**, distinct from sheltering and from resting.
- **A three-rung opinion ladder**: own household +18, own band +6, anyone else
  −6, with blood kinship separate and additive on top.
- **An entity picker** (`ui/EntityPicker.ts`) replacing blind click-cycling, and
  hit radii that match what the renderer actually draws
  (`Renderer.hitRadiusOf`).
- **Character creation** (`ui/NewGame.ts`) over a world that already exists.
  `?skipIntro=1` bypasses it.

## Verifying a change

Four layers, fastest first. `npm run verify` chains them.

```bash
npm run typecheck      # ~3s
npm test               # unit + determinism            ~1s
npm run sim:check:all  # world health, every scenario  ~15s
npm run e2e            # Playwright                    ~21s
```

`npm run sim:seeds` runs a scenario across ten seeds and reports mean survival —
the only way to tell whether a change to the food economy helped, since one long
run is chaotic. Ten seeds cannot resolve a change of under about ten points; use
`--seeds 20` for anything smaller.

The `craft` scenario exists because knowledge takes years to work out, so no run
in the suite ever made anything or reached a gated design, and every check about
either reported n/a. Its founders start knowing three technologies through
`population.startingTech`, which is empty in every world a player starts. Moving
the starting conditions until a run can reach the thing under test is the same
affordance `harsh-winter` uses when it shortens a season to six days.

`npm run sim:check` is the one to reach for first: 38 named checks across five
scenarios, and checks a scenario cannot exercise report **n/a** rather than
passing silently. `npm run why -- --person 0 --from 1700 --to 1760` prints one
person's score table tick by tick, which is the actual reason for every
decision they make.

## Human sleep pressure — M15 review, 2026-10-03

`core/Circadian.ts` computes perceived fatigue from physical debt plus a continuous
cosine of the day's fraction: midnight adds pressure and noon subtracts it.
`needs.circadianAmplitude` is 60 fatigue points initially; zero removes the clock
modulation, and `motivation.nightSleep` disables its use. The scorer and autonomous
waking read the same quantity. Sleeping reduces physical debt without cancelling
the clock's pressure, so reaching zero debt at midnight does not cause a repeated
wake/sleep loop. Exhaustion can outweigh daytime alertness and permit a nap;
hunger, thirst, danger and a crying baby can interrupt sleep at any hour.

Rest and sleep query the building spatial hash for a usable nearby roof even in
warm daylight. Both carry that destination and approach it before recovering.
Cold sheltering retains its separate refuge destination. The clock does not
assign an action: food, water, safety and the other scores still compete.
Player orders to sleep recover physical debt; an order to rest remains held
when rested, while urgent interruptions stay visible through onStopped.

Iron's `bloomery` node uses the existing furnace and shared crafting executor:
`smelt_iron` consumes ore/charcoal and produces `iron_bloom`. Recursive recipe
sourcing asks for missing ore or the sticks for charcoal without new AI biases,
streams or spawning. The short `ironsmiths` gate exercises an ordered supplied
charge; autonomous iron supply remains unmeasured; forging is described below.
See [m15_phase40_iron.md](m15_phase40_iron.md).
`forging` now follows `bloomery` in the Metal web. `forge_iron` uses the
same crafting executor at `anvil`, a station containing a stone work surface
and stone-headed hammer, to turn one supplied bloom into `wrought_iron`.
The station definition participates in the ordinary band construction planner;
craft progress remains banked on the crafter through urgent interruptions.
No new RNG stream or LOD integration is introduced. The short `forgers` gate measures an ordered charge only.
See [m15_phase40_iron.md](m15_phase40_iron.md).
`carburising` converts wrought iron and charcoal into steel at the anvil;
its sword reaches the same weapon reader used by hunting and combat.
`iron_tools` provides axe, adze, sickle and spade through the existing
felling, construction, reaping and earthwork readers. These readers require
both the physical tool and knowledge and choose the best tool without stacking.

`ploughshare` belongs to the Field web. An iron plough and a nearby same-band
pen with two unleased live heads enable an explicit plough-and-sow mode of
`sow`. Draft leases use reciprocal person/pen IDs and are derived from the
active action; cancelled or dead owners cannot strand a team. Culling through
the action and the direct store API preserves the leased pair. The paid
ploughing factor belongs to the crop until harvest, rather than to the farmer
or a pen that might disappear after sowing. Work still honours the existing
sowing interruption path. No additional RNG forks or animal species are used.

## Autonomous travel commitment — M15 brain cost, 2026-10-08

`Brain.think` can select a dominant viable need, then store the chosen trip on
`Person.commitment`. This is travel intent, identified by action and destination
entity (coordinates only for point goals); `clearTarget`/`forgetPlans` clear it.
While travelling with no work timer, `Simulation.step` retains the intent and
compares seven current pressures on the existing thinking cadence instead of
re-running the spatial scorer. Ordinary switches require a pressure margin;
danger, injury, family emergencies and competing critical hunger/thirst can
wake earlier. Timed work uses the existing ActionSystem interruption checks.
Place observation retains its original cadence. Player orders and filtered
player autonomy retain their existing selection path.

Commitments use the existing seeded `choiceRng` for close drive ties; no fork or
spawn sequence changes. The person checkpoint persists the intent, and live
continuation compares full records including RNG on each tick. Legacy persons
without intent load with null; a wholly legacy AI policy gets explicit current
defaults. This policy intentionally changes future behavior of legacy saves.
Autonomous abandonment queues an optional source flag on the existing stop
notice and never creates a resumable order. The UI reveals the reason only for
a selected/commanded NPC whose Knowledge level is known or close.

Care trips can retain a visible/remembered recipient's hunger as baseline
pressure with a null self-need driver, so the caregiver's own low hunger does
not cause a turn back. Edible dropped food is also a valid hunger answer.
A crying-baby exception verifies that carried food and the selected recipient
match the cry; non-food gifts still interrupt. Timed work discards travel intent
before Simulation reads the stateful cry signal, leaving that read to the
ActionSystem interruption path. The scorer and interruption policy share the
edible-inventory helper.

## Geographic comarca book — M15 phase 34b, 2026-10-09

`WorldState.tileLedger` keeps detached geographic comarca revisions. Its v1
book reuses the terrain/object codecs and canonical corpse references; root
records v3 retain it, while v1/v2 migrate to an empty book. Root save/load
checks geography and calendar dates. Hydration is an exact-date detached graph,
not authority transfer or elapsed off-map ecology. See
[m15_phase34_frontier.md](m15_phase34_frontier.md).

`CompactBandRuntime` can now attach at any tick. Its first food/work interval
ends at the next midnight; potential, labor, crop growth and soil recovery are
limited by elapsed ownership. Calendar v2 retains `dayStartTick` and reads v1;
runtime v1 derives duration from `startTick` and the pending period. Policies
supply already interval-specific demand, work and water. They cannot override
the derived duration. See [m15_phase34_partial_day.md](m15_phase34_partial_day.md).

`ComarcaInventoryTransfer` escrows explicitly named physical inventories with
item types, Map order, fractional spoilage carry and cache versions. It consumes
explicit quantities via `Inventory.remove` and restores once to empty sources,
after validating all destinations. Its JSON copies have no global authority;
the coordinator must deduplicate persisted transfers and reconcile typed stock
with the compact ration ledger. See [m15_phase34_inventory.md](m15_phase34_inventory.md).

`ComarcaInventoryTransfer.consumeRations` now withdraws a finite demand from
explicitly ordered typed food stacks, preflighting the entire policy and cache
increments. It preserves materials and spoilage carry and reports actual
nutrition/shortfall. The compact ledger's `withdrawn`, rather than total
`consumed`, is the charge against pre-existing stock. Stored production and
mid-day consumption still need the frontier coordinator; this API does not
activate off-map ownership. See [m15_phase34_rations.md](m15_phase34_rations.md).

`ComarcaInventoryDecay` v1 holds a detached typed escrow, daily sweep anchor,
clock, spoil rate and explicit per-source preservation factors. It applies
Inventory.spoil once at each midnight, validating all cloned states before
publishing. A zero rate leaves stock/carry unchanged; a partial-day ownership
transfer still receives the detailed full daily inventory sweep. Production
and intake remain partial intervals. Consumed/arriving stock must be applied
chronologically by the future authority coordinator; no correspondence is
claimed across unobserved changes. See [m15_phase34_decay.md](m15_phase34_decay.md).

### Frontera de comarca activa — M15 fase 34, 2026-10-09

WorldState mantiene un único Simulation ejecutable y un IdSpace global. En una llegada valida propietarios preparados, registra el origen en TileLedger, retira la autoridad vieja y publica la nueva. Fuera del mapa hay registros y ComarcaOffmapRuntime: cuerpos compactos y ecología física, nunca otro step detallado. El reloj global liquida las comarcas antes de reentrar. WorldStateRecord v4 incorpora ComarcaFrontier v4; versiones anteriores siguen cargando. Las memorias locales se separan por comarca y las identidades/relaciones familiares son mundiales. Las cohortes macro descuentan sus residentes materializados, que conservan cuerpos e IDs fuera de la región. Los exploradores pasan dos días compactos y solo su retorno comunica observaciones. Ver m15_phase34_travel.md y m15_phase34_offmap_runtime.md.

## Canoa física — M15 fase 35, 2026-10-09

World conserva el modo boat de balsa dulce y añade logboat con regiones propias para mar resguardado. Raft.ts resuelve técnica, objeto y seguridad del medio para órdenes, movimiento, necesidades e interrupciones. aboardBoat es una observación pública del movimiento que evita leer inventarios privados desde el renderer. Ver m15_phase35_logboat.md.

## Viaje fechado — M15 fase 35, 2026-10-09

ComarcaFrontier v5 guarda una ruta y el único checkpoint de destino preparado. WorldState mantiene la autoridad detallada en el origen durante el tránsito y transfiere al destino al llegar. Las versiones anteriores cargan sin ticket. La partida incluye seguidores aceptados y dependientes cargados. Cada tick de ruta usa necesidades y consumo habituales y cada medianoche deteriora provisiones físicas; el cero global de spoilRate no desactiva ese deterioro exclusivo del tránsito. El ticket avanza solo viajeros: residentes/ecología del destino y LifeSystem.daily quedan fuera de este adaptador. Transport.ts calcula alcance y duración a partir de técnica y medio físico. Ver m15_phase35_journeys.md.

Los animales de transporte tienen una asignación recíproca persona/animal. TransportAnimals resuelve la entidad viva canónica y valida práctica, dueño y alcance; las cachés no crean capacidad por sí solas. Una pasada de generación derivada de semilla añade asnos/caballos después de los spawns existentes sin consumir spawnRng. La velocidad de monta se aplica solo a viajes y retorno de exploración.

La vela concede alcance marítimo únicamente al plan de viaje con canoa y vela físicas y sus dos prácticas. El modo de paso local sigue siendo el de la canoa; la vela no altera los costes del movimiento local.

## Noticias y tráfico mundial — M15 fase 36, 2026-10-09

WorldNews es un registro acotado de cada persona. SocialSystem etiqueta origen y transmite solo el hecho contado en un contacto real; cruzar o llegar no publica noticias. El archivo mundial resuelve sujetos ausentes sin mutar al propietario extranjero.

WorldTrafficCoordinator vincula la agenda WorldCaravans a un único checkpoint por partida en tránsito. Personas y mercancías tienen un propietario: comarca activa, comarca aparcada o tráfico. El comercio deposita la carga al llegar, negocia existencias físicas por baseValue y regresa tras el campamento; conserva provisiones consumibles y cadáveres. La raíz v5 guarda tráfico y lee v1–v4 con tráfico vacío. Llegadas nuevas retiran residentes reales del macro; técnicas aprendidas llegan a su sociedad con un portador de vuelta en su región. La raíz despacha incursiones aceptadas después del step y las entrega a las acciones locales por el borde. No hay segundo motor detallado ni inventario macro inventado.

La vista RivalHouseView recibe archivo mundial, pero cada nombre pasa por Knowledge y la memoria de enemistades es la del hogar observado. La reconciliación del regreso conserva la memoria llevada sin sumar dos veces una historia compartida. Ver los contratos m15_phase36_news.md, m15_phase36_traffic.md y m15_phase36_raids.md.


## Ropa y calor — M15 14c, 2026-10-11

Brain añade take_off_garment para NPC con experiencia propia de abrigo, ambiente cálido y frío bajo. Usa el temporizador e interrupciones existentes de Equipo, sin nuevas tiradas. Los umbrales se guardan en AiConfig; los checkpoints anteriores reciben los defaults completos y rechazan grupos parciales. Las armaduras dedicadas conservan su función. Ver m15_phase14c_heat_removal.md.


## Bolsillos vestidos — M15 14c, 2026-10-11

GarmentPockets comparte el cálculo entre Carry y Person. La prenda debe estar poseída en su hueco canónico; pocket aumenta capacidad agregada y límites de small, sin otro ledger de contenidos. ActionSystem reconcilia al completar cualquier cambio de ropa; transferir o dejar la última prenda usa la reconciliación existente y deposita exceso físico. La capacidad se deriva al cargar, sin campo mutable ni cambios en streams. Ver m15_phase14c_pockets.md.
