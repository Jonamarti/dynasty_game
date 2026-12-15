# Instructions for AI agents working on Dynasty

Read this before touching anything. It is short on purpose. Everything here is
either a rule that will break the project if you ignore it, or a shortcut that
will save you an hour.

Deeper documentation lives in [docs/](docs/): architecture, known bugs, next
steps, performance, and a changelog with the reason for every change.

---

## Orientation, in the order that is actually useful

1. `docs/architecture.md` — the rules that hold the design together.
2. `npm run sim:check` — run it before you read any code. Forty-five named
   checks and a world health report in about a second. It tells you more about
   the current state of the game than any file will.
3. `src/sim/core/Simulation.ts` — the spine. Constructor, `step()`, and the
   order the systems run in.
4. `src/sim/ai/Brain.ts` — why anybody does anything.
5. `docs/bugs.md` before you "fix" something that looks broken. It may be known,
   investigated, and deliberately left.
6. **M16:** read `docs/m16/README.md` sections 1–6 and your phase card;
   follow its phase protocol.

---

## Rules you must not break

**Modular simulation (owner decision, 2026-12-02; #95).** Repair core mechanics
before adding AI sophistication. Refactor in independent, behavior-preserving
slices; keep physical contracts, call order, RNG and the full default profile.
Only register a module when its actual decision, entry, execution and update
paths are gated; UI-only filtering is not isolation. Shared survival, permission,
kinship and physical resource rules must not disappear with political modules.
Use [the module contract](docs/qa/m16-modular-simulation.md), verify full-profile
parity, on/off opportunity fixtures, and current-build checkpoint continuation.
Lab configurations start a new detailed world; no live toggles or unsupported
world-root/compact mode. This extends M16 D-21/R15 for isolation, not a license
to re-pin or bypass existing CI. Do not mix independent mechanics fixes into
a structural change.

**Never call `Math.random()`.** Anywhere. Every draw comes from a seeded `RNG`.
A determinism test is the tripwire.

**Never reorder the RNG forks in `Simulation`'s constructor.** Append new
streams at the end. The fork order is the seed contract; inserting one silently
invalidates every saved seed and every pinned test world.

> **"The end" is not where the comment says it is.** The named fork block ends
> at `recordRng` — the **eleventh** of twenty-three — with a comment inviting you to
> append after it. Twelve more forks sit below that invitation:
>
> | # | fork | line |
> |---|---|---|
> | 12 | anonymous, handed to `seedInitialForest` | `Simulation.ts:588` |
> | 13 | `fishRng` | `Simulation.ts:602` |
> | 14 | `grainRng` | `Simulation.ts:607` |
> | 15 | `choiceRng` | `Simulation.ts:613` |
> | 16 | `hearthRng` | `Simulation.ts:618` |
> | 17 | `cultureRng` (M12 phase 2d, each band's regard for strangers) | `Simulation.ts:623` |
> | 18 | `floraRng` (M15 phase 20, which species each berry bush is) | `Simulation.ts:628` |
> | 19 | `healthRng` (M15 phase 21a, which body part a blow lands on) | `Simulation.ts:639` |
> | 20 | `herbRng` (M15 phase 21d, where the baneberries and the yarrow stand) | `Simulation.ts:644` |
> | 21 | `ecologyRng` (M15 phase 23e, where the hunters begin, and every kill and bite) | `Simulation.ts:652` |
> | 22 | `edgeRng` (M15 phase 23h, which herd comes in at the rim, where, and which one leaves) | `Simulation.ts:660` |
> | 23 | `oreRng` (M15 phase 37, where the native copper lies on a classic island; a map world draws each kind from its own derived stream) | `Simulation.ts:776` |
> | 24 | `ironRng` (M15 phase 40a, where bog iron lies on a classic island; a map world draws it from its own derived stream) | after `oreRng`, before `spawnResources` |
> | 25 | `redOchreRng` (M15 phase 14d, where finite red-ochre deposits lie on rocky ground; a map world uses its own derived stream) | after `ironRng`, before `spawnResources` |
>
> **The genuine append point is the line after the last row of that table**,
> immediately before the `spawnResources` block. Appending where the comment
> invites you consumes the draw the forest fork expects and silently replants
> every wood in every saved seed; appending between the fish and the grain does
> the same to the cereal.
>
> A fork appended genuinely last cannot shift anything, and the reason is worth
> knowing: `this.rng` is drawn from **only** by these twenty-five `fork()` calls —
> nothing else in the constructor takes a number from it — so a twenty-sixth at
> the bottom leaves all twenty-five exactly where they were.
>
> This paragraph has been wrong before, which is the reason for the table. It
> used to call the forest fork "the fourteenth" and describe it as the last one
> — true when it was written, and false from the moment M8.1 appended `fishRng`
> and M8.2 appended `grainRng` behind it, and again once M11 phase 1a appended
> `choiceRng`, M11 phase 9b appended `hearthRng`, M12 phase 2d appended
> `cultureRng` and M15 phase 20 appended `floraRng`. M15 phase 40a appended `ironRng` after the entire existing block. The line numbers drift
> with every edit above them, so trust the order and search for the name. **If you append a stream, add
> its row here in the same commit**, or the next person inherits the same trap.

**And forks are not the only way to shift a stream.** `spawnResources`,
`spawnHerds` and `spawnPeople` all draw from **one shared `spawnRng`**, so adding
an entry to the `plan` array in `spawnResources` moves every herd and every
person in every world. That is not a fork-order violation, so **the determinism
test will not catch it** — it compares two runs of the *same* build. Give a new
resource kind its own appended stream and spawn it in its own pass after
`spawnPeople`, or every before-and-after measurement you take is meaningless.

**Never import the renderer or touch the DOM from `src/sim/`.** The headless
harness depends on this, and the harness is the whole feedback loop.

**Every long action needs an interruption check.** If you add anything to
`ActionSystem` that runs for more than a few ticks, it calls
`this.interruption(person, ctx)` and honours the result. A committed person does
not re-plan, so this is the *only* thing that can reach them. Two of the worst
bugs in this project's history were a long action without one.

**And a long action must bank its progress somewhere.** The check is not the
only ceiling: a novice picks up thirty-five points of thirst in about four
hundred ticks, so any single uninterrupted pull longer than that is stopped,
restarted from nothing, and never finishes. Anything above roughly 140
`workTicks` needs its progress stored on the thing being worked on — see
`Building.progress` and `Inscription.progress`. Shrinking the job until it fits
only moves the line.

**Every proximity query goes through a spatial hash.** Never scan an entity
array for "the nearest X".

**If the simulation refuses, stops or abandons something, the UI must say why.**
This is a standing instruction from the project owner. `interruption()` and
`abandon()` between them carry twenty reasons and, as of M6a, every one of them
was telemetry-only — so from inside the game an order just stopped and the
character went back to "thinking". `Simulation.lastRefusal` is the pattern to
extend, not to reinvent. An action whose failure paths are invisible is not
finished. See M6c in `docs/m6_plan_households_sleep.md`.

**Every word a player can read goes through `t()`.** The game is in English
and Spanish (`src/i18n/`). The English sentence is the key — `t('{name} obeys',
{ name })` — and the Spanish goes in `src/i18n/es/`. `i18n.test.ts` fails on
any literal key without Spanish and on any data-table label it cannot see;
`npm run i18n:soak` runs a world in Spanish and flags sentences the simulation
built without `t` at all. Never build a sentence by gluing English fragments
together (`a.name + ' and ' + b.name`): Spanish needs the whole template to
move the words and agree the genders. Keys are read by a regex, so pass `t` a
single literal, never `'…' + '…'`. With the language at English `t` returns
the English unchanged, which is why `sim:check:all` stays bit-identical.

**Never let the UI read a stranger's private state.** Names, skills, condition
and history all route through `sim/social/Knowledge.ts`. This includes the
entity picker and any new panel.

**Never edit `public/art/` by hand.** Those PNG and JSON files are generated from
`art/src/` by `npm run art:build` and committed. Change a generator, rebuild,
and look at `npm run art:sheet`. `src/render/__tests__/art.test.ts` fails if
the sheets and the generators disagree, or if the game gained a species, a
building, an expression or a held object the art does not draw. See
`art/README.md` and `docs/m15_art_pipeline.md`.

**Animation event timestamps are observations, not AI inputs.** Animal
`lastMealAt`, `lastAttackAt` and `lastRunAt` are written by real events without
extra RNG draws. Never let decisions or food yields depend on them, and never
infer sleeping from inactivity. Animation phases follow the simulation clock
so pausing freezes them. Report shared sheet/cache pixel bytes separately from
JS heap, process working sets and GPU memory; a synthetic pose workload does
not establish FPS for hundreds of simulated NPCs.

**Every full-screen overlay needs `[hidden] { display: none; }` in the CSS.**
An author `display` beats the browser's rule for the `hidden` attribute, so a
hidden overlay stays laid out and swallows every click on the game underneath.
This project has now made that mistake four times. Look at `.succession`,
`.newgame`, `.picker` and `.techweb` in `src/style.css`.

**An overlay that redraws every frame cannot be hovered.** Rebuilding
`innerHTML` sixty times a second detaches whatever node the cursor is over
before a hover lands on it, so the panel never responds and nothing throws.
`TechWeb` keeps a digest of what is on screen and redraws only when it changes.

---

## Save compatibility policy (owner decision, 2026-10-25)

**Until the project owner explicitly declares the first beta, do NOT spend
development, agent, review or CI time on compatibility with save files created
by earlier alpha versions.** In particular:

- Do not implement migrations for old-alpha checkpoints/serialized object graphs,
  repair legacy building layouts, or write/update dedicated old-save regression
  tests or historical fixtures just to support older versions.
- Do not block an alpha feature PR or a milestone gate because a *previous*
  alpha's save file cannot load. Label such issues `deferred-to-beta` and
  document them in the beta compatibility backlog, rather than fixing them.
- **Still required:** save/load and checkpoint continuation in the **same
  current build**, deterministic replay, correct persistence of new state,
  and valid current-version data. Do not mask failures in those tests.
- At beta, the owner will decide which historical versions (if any) must be
  supported and whether to migrate, reject with an explanation, or start a
  new save format. Do not infer that all old alpha saves must become compatible.
- Previously completed small fixes can stay; do not expand or reopen them
  without an owner request.

This policy overrides any older phase card or R11/R23/R24 wording that
suggests migrating or regression-testing *old-alpha* saves while still in
alpha. It does **not** waive the in-version round-trip tests those rules require.

---

## M16 rules

These rules supplement the project rules above. The full M16 protocol and phase
cards are in `docs/m16/README.md`.

- **R0 stop rule:** if a card does not match the code, do not invent. Record
  phase, expected behaviour, what you found, and file/line in
  `docs/m16/doubts.md`; adapt only when the goal is unambiguous and the
  difference is a name, otherwise leave the phase and take the next independent
  one.
- **R11 saved state:** register any new class hung on `Person`, `Household`,
  `Band` or `Building` in `persistence/EntityRecords.ts` (`constructorEntries`)
  and add a round-trip test: save, load, compare, advance, compare. Plain data
  saves automatically but still gets the test.
- **R12 daily values:** store values computed once a day on the person; do not
  recompute them on load.
- **R13 off equals before:** with a block's switch off, seeds 1, 2, and 3 of
  `band` at 3,000 steps must match the pinned baseline checkpoint fingerprints.
- **R21 red baseline:** at `0.15.160`, `sim:check:all` has 43 scenarios, 17
  clean and 118 failing checks (`docs/m15_closeout_20261016.md`). Done means no
  new unexplained failure, not that the inherited matrix is green.
- **R22 capability test:** do not close a bug without a test named after what
  the player expects (for example `m16-hearth-buildable`). If it passes on
  current code, keep it as a regression test, record that it was already fixed
  and when, and change no game code; if it fails, it is the live bug.
- **R23 config migration:** every new `Config` key needs a checkpoint
  migration that restores the old behaviour and a test that loads a checkpoint
  without the key and advances it identically.
- **R24 persistence:** all state the player can see or that affects play,
  including UI state such as explored fog, persists across save/load with a
  round-trip test. Rebuilding it approximately on load is not acceptable.
- **R26 e2e registration:** add every new e2e spec to the explicit list in
  `package.json` → `scripts.e2e`, or it will never run.

---

## Versioning

**The game stays in alpha until the project owner says otherwise.** This is a
standing instruction from the owner, not a judgment call an agent gets to
make — "feature complete," "stable," or "ready for testers" are not triggers
for leaving alpha. `package.json`'s `version` field is the single source of
truth: `GAME_VERSION_LABEL` (`src/ui/GameVersion.ts`) formats it with the
checked-out commit (`v0.15.28-alpha (a1b2c3)`) and the label is mounted once,
directly on `document.body` in `main.ts` (`.game-version` in `src/style.css`),
pinned to the bottom-right corner on every screen — the main menu and every
in-game screen alike, not just the world picker. Don't recreate it inside an
overlay's own root: anything appended there inherits that overlay's `[hidden]`
and disappears the moment the overlay closes, which is exactly how it was
missing from every screen but the main menu before M15 phase closed this gap.

**Format while in alpha: `0.<milestone>.<count>-alpha`**, e.g. `0.15.28-alpha`.
The middle number tracks the milestone (`15` for M15); the last number is a
running count of accumulated changes inside that milestone, not a semantic
patch level — bump it by one in every commit that changes game behaviour
(a milestone phase, a fix, a tuning pass), so the number on screen says how much
has shipped since the milestone opened, not whether anything is "stable."
Docs-only or tooling-only commits don't need the bump. Reset the count to `0`
and bump the milestone number, in the same commit as the milestone's first
change, when work on the next milestone begins.

**Never remove `-alpha`, never write a `1.0.0` or bare `x.y.z` version, and
never call any build "beta" in the UI label, a commit message or the
changelog**, unless the owner has explicitly said to move out of alpha. SemVer
reserves `0.x.y` for exactly this project's situation: the game's core
mechanics and content are still being decided, not just balanced, regardless
of how finished a given milestone feels. If a milestone's completion makes you
think the project is beta-ready, say that in the commit message or
`docs/next-steps.md` and let the owner decide — do not change the version
string to express that opinion yourself.

---

## Verifying your work

**Mechanics first (owner direction, 2026-12-01).** Preserve reproducible seeded
simulation; do not add decision randomness during the basic-mechanics repair.
See [M16 mechanism-first verification](docs/qa/m16-mechanism-first-verification.md)
for the complete matrix classification and shadow diagnostics. A changed history
is not by itself a functional bug, nor is N/A a pass. **Owner direction
2026-12-09 (#182):** during isolated capability repair, CI reports but does not
block on historical adverse transitions in the emergence layer. All other
layers, full coverage, actual unit/controlled tests, E2E, pinned R13 and full
job proof remain required. Do not waive mixed interaction failures or re-pin.
See the isolated capability plan; reactivate emergence by explicit owner review.

**Commit every functional change separately.** Use an `m16:` prefix for M16 work,
and keep each commit focused on one feature, instrument or measured fix. After
each meaningful milestone, save a screenshot set under `artifacts/screenshots/`
using the project's screenshot tour (`npm run shots`) or an equivalent capture
that clearly shows the current game. These captures are a chronological visual
record for `development_progress`; do not overwrite earlier milestone captures.

**Each functionality ships with its documentation and tests.** Update the
plan and `docs/changelog.md` in the same commit, and add or update meaningful
tests for the new behaviour. Record unresolved findings in `docs/bugs.md`.
When the UI changes, capture the changed screen under a new, dated milestone
directory in `artifacts/screenshots/` and record its path in the changelog.
An existing failing baseline must be reported separately from new regressions;
do not describe a failing verification run as passing.

Four layers, fastest first. `npm run verify` chains them. Run at least the
first three before you claim anything works.

M16 verification levels (owner instruction, 2026-10-20): run focused checks
per functionality, and the complete unit suite once per phase, not per commit.
Do not run the full level or cohorts unless your phase card asks for it.

| Level | Command | When |
|---|---|---|
| Fast | `npm.cmd run check:fast` | each change; typecheck plus the explicit rules subset in `vitest.fast.config.ts` |
| Area | `npm.cmd run check:area -- <area>` | phase close; scenario tags, inherited reds still fail |
| Unit | `npm.cmd test -- --maxWorkers=1 --testTimeout=15000` | once per phase; all unit and integration tests |
| Full | `npm.cmd run check:full` (alias `verify`) | stage close; typecheck, all tests, matrix including slow scenarios, all E2E |

`check:fast` is deliberately a named subset, not evidence that the complete
suite passed. `e2e:ui` excludes the browser render/population budgets for a
focused UI run; `e2e` and `check:full` retain those assertions.

**Integrate at session close, not only at milestone close.** Before ending a
work session, complete the current batch's required verification and merge its
finished, committed changes from the work branch into `master`. Do not wait
for the entire milestone to finish, and do not ask for merge permission again:
this is the owner's standing authorization (2026-10-20). Keep one commit per
functionality with its docs and any required UI captures. Investigate new
failures before merging; inherited documented red checks are not a reason to
withhold integration when the comparison shows no new unexplained regression.
If verification is still running or a new regression blocks integration,
state the exact pending check or blocker and leave an explicit handoff; never
silently omit the merge. Milestone close still requires its full verification
and closeout. The owner pushes `master` to GitHub; never push unless asked.

**New e2e spec:** add its path to the explicit list in `package.json` under
`scripts.e2e` (M16 R26), or the standard suite will not execute it.

```bash
npm run typecheck      # ~3s
npm test               # unit + determinism             ~1s
npm run sim:check:all  # world health, five scenarios   ~15s
npm run e2e            # Playwright                     ~21s
```

Useful extras:

```bash
npm run sim:check -- --scenario century   # 2 in-game years; the only run that
                                          # says anything about generations
npm run sim:check -- --scenario craft     # the only run in which anything is
                                          # made: its founders start knowing
                                          # three technologies, because working
                                          # one out from nothing takes years and
                                          # every check about crafted goods
                                          # otherwise reports n/a for ever
npm run sim:check -- --scenario scribes   # the only run in which anything is
                                          # written down. Same trick, for the
                                          # same reason: writing sits behind
                                          # marking, stoneworking and farming,
                                          # and no run reaches it from nothing
npm run sim:seeds                         # the same scenario across 10 seeds:
                                          # mean survival, collapses, who starved
npm run why -- --person 0 --from 1700 --to 1760   # one person's score table,
                                                  # tick by tick
npm run shots                             # screenshot tour to artifacts/
```

`npm install` needs `--legacy-peer-deps` on this machine.

**In PowerShell, use `npm.cmd` when forwarding script flags.** On this machine
`npm.ps1` dropped `--maxWorkers` and `--testTimeout`, leaving `vitest run 1
15000`: six filtered tests passed while the full suite had not run. Use
`npm.cmd test -- --maxWorkers=1 --testTimeout=15000` and check the echoed
command and file count. The same trap dropped `--grep` from the screenshot
tour; use `npm.cmd` or the runner's Node CLI for focused captures.

**If `npm run e2e` dies with `EACCES` before any test runs**, Windows has
reserved Vite's port. `netsh interface ipv4 show excludedportrange protocol=tcp`
lists the reserved ranges — on this machine 5111-5210 swallows the default 5173
— and `DYNASTY_PORT=5399 npm run e2e` moves it out of the way.

### Reading the health report

- **n/a is not a pass.** It means the scenario could not exercise the check. A
  summer run says nothing about shelter; a one-band run says nothing about
  strangers. If your change makes a check go from PASS to n/a, you have probably
  removed the behaviour, not fixed it.
- **Chase the report, not the check.** The population table above the checks is
  where the real story is: watch the `fruit`, `cold` and `store` columns
  together and the winter die-offs are obvious.

---

## Things that will waste your time if nobody tells you

**The `century` scenario is chaotic.** Two runs of different code produce wildly
different worlds, and `population-persists` sits near its threshold. A check
flipping between runs is usually divergence, not your change. Measure the
*mechanism* (telemetry counters, `npm run why`) rather than the end state.

**For anything that touches the food economy, use `npm run sim:seeds`.** One run
cannot tell you whether the world got better. People were once starving beside
storage pits holding fourteen hundred items and *every named check passed*;
across ten seeds the same change showed up as mean survival going from 40% to
59%. Ten seeds takes about fifty seconds.

**But ten seeds cannot resolve a change of under about ten points.** M6b phase 1
measured five variants of one change, none of them aimed at the food economy, at
73.1%, 65.2%, 64.4%, 63.6% and 59.3% — and at one point a *strictly better*
skill-learning rate came out nine points worse than what it replaced, which is
chaos rather than a mechanism. Pass `--seeds 20` (about a hundred seconds) for
anything smaller than the larder fix, and never pick a coefficient because one
ten-seed run liked it.

**Before adding a check, verify it fails on the broken build.** Two checks were
written to guard that larder bug and both were deleted after being measured
against it: withdrawals as a share of deposits is *higher* in the broken world
than the fixed one, and the starvation counts overlap. A check that looks
reassuring and detects nothing is worse than no check, because someone will
trust it.

**Coefficients in `Brain` are calibrated against each other.** Changing one
bias can silently disable a gate somewhere else. When you change a weight, run
`ai-uses-many-actions` and look at the distribution, not just the pass/fail.

**Proximity dominates the scorer.** If a new action never fires, the reason is
almost always that something else is nearer, not that its coefficient is
slightly low. `hunt` scored zero until its weight was raised to nine.

**Do not tune a check until it goes green.** If a check fails, find out whether
the *world* is wrong or the *check* is wrong, and say which in your commit
message. Two legitimate check fixes happened in M6a — `people-in-bounds` was
recomputing a predicate `World.inBounds` already owned, and `animals-flee` was
measuring distance to the wrong person — and both were fixed because the
measurement was wrong, with a comment explaining why.

**Do not ship a comment asserting a cause you have not confirmed.** M6a tried
lowering the courtship gate on a plausible theory, measured no change, and
reverted rather than keeping a change with a false explanation attached.

**e2e specs encode premises that milestones change.** When founding families
landed, three specs failed because "the next person in the list" had stopped
being a stranger and become the player's wife. That is the spec being out of
date, not the game being broken — but check which it is before you edit a test.

**Playwright clicks need the target on screen.** The camera frames the player; a
click outside the canvas never reaches the game and the selection silently stays
put. Snap the camera first (`d.camera.snapTo(x, y); d.camera.following = false`)
— several specs already do.

**Use `?skipIntro=1` in any new e2e spec** unless you are testing character
creation itself.

**Do not create directory junctions into this project from a scratch directory
you intend to delete.** `git worktree remove --force` follows them and will
delete the real `node_modules`.

---

## House style

The code in this project is heavily commented, and the comments explain *why*,
usually with the failure that motivated the design. Match that. A comment that
restates the code is worse than none; a comment that records the bug a line
prevents is the most valuable thing in the file.

Prefer extracting a shared helper over writing a second implementation —
`moveToward`, `linkFamily`, `inheritTraits` and `hitRadiusOf` all exist because
two copies of the same idea drift apart, and the drift always shows up as a
mystifying bug months later.

When you finish a pass, add an entry to `docs/changelog.md` with the date and
the reason for each change, and update `docs/bugs.md` with anything you found
and did not fix.
