# M16 #58 — mortality pilot (2026-11-30)

Experimental branch only; **do not merge**. Control source 3a078ff616db005a1353aebe5de203de8aa3527c, v0.16.40-alpha.
No game source, thresholds, fixtures, baselines, ordinary CI or Pages edits.
Run the dedicated workflow on this branch with the repository's pinned Node.
Guard runs the same band/2 world in separate processes with and without observation and rejects a different complete checkpoint fingerprint. No pilot jobs run unless that guard and typecheck pass.
Pilot: eight scenarios, default scenario seed and alpha/beta, original scenario-specific horizons. Early stop only for extinction. Max two parallel independent runners, seeds serial within each runner. Three seeds are for diagnosis, not a balance verdict. Expand to 20 paired seeds per arm after isolating mechanisms.

Artifacts contain per-seed population, births, deaths by cause and age, alive ages, actor-days, daily population and physical stocks, midnight sleep/roof observations, and bounded histories from the three days before every observed death (12 snapshots/day, plus exact terminal state before die). Decision fields come from the actual Brain.score call, not from rescoring the dying actor. Record its tick: a stale decision is not current opportunity. Stops are counted calls, not unique trips; own-band physical stock and food in world are not proof of permission, knowledge or reach. A roof observation means physical geometry, not an admission verdict. Carried food and knowledge of poison are reported separately. Untraced deaths are explicit and must be investigated. Infant is <1 year; children are defined by simulation's isChild. Raw deaths are not rates across unequal horizons.

Use these data to classify avoidable deaths and pick one minimal correction, then use an independent branch/PR and reproduce the defect; do not conclude that removing a stop improves mortality. Compare actual deaths per actor-day, final/minimum population, births, extinction, food opportunity and competing causes. For approval require matched seed cohorts, ordinary gates and no unexplained regressions. No changes to difficulty or birth rates without owner discussion.

Local environment cannot resolve GitHub, so this is prepared for Actions; execution not claimed until results exist.

## Extension — decision oscillation (owner request)

The first run 46418962970 stopped before installation because checkout depth=1 made HEAD^ unavailable. The ordinary fast gate succeeded. The follow-up fetches three commits and verifies the unchanged simulation against the exact control, with a five-file scope. No verification weakened.

Wrap the existing Brain.think, ActionSystem.execute and noteStop without rescoring or drawing RNG. Count actual chosen actions, transitions, same-verb goal changes, repeated refusals and same-tick choice/stops. Non-overlapping quarter-day actor windows: A-B-A-B (four successive distinct family runs) with at least one survival family; three or more identical stop calls. Label a low-observed-relief pair when each involved survival need has <1 point of observed positive relief within execute calls in that window. This is diagnostic only, not a balance threshold or proof of wasted time; action relief outside execute (e.g. passive warmth), changes at window boundaries, progress in crafts, travel and unsampled compact actors are limitations. Do not equate time in flagged windows with wasted time. Keep exact counts and bounded examples (first eight and last sixteen choices; forty example windows per seed, recent flagged windows on death, per-actor totals). Explicit orders and player excluded from choice/execute observer. No modification of game state, score, or interruption rules. Test A-B-A-B, same-family repeats, and meaningful relief. Compare with mortality, decide whether to share wake/score predicates or add commitment improvements only after evidence; preserve danger and dependent care interrupts.

## Diagnostic runner correction

Run 46422307719: exact source check, pinned Node and typecheck passed; Vitest did not discover tools/m16-decision-cycles.test.ts because ordinary configuration only includes src/**/*.test.ts. The separate experimental configuration explicitly registers that file. No normal gate changed. Increased fetch depth and replaced path count with exact six-file allowlist. Pilot remains gated by real tests and equal full checkpoint.
