# M16 #58 — mortality pilot (2026-11-30)

Experimental branch only; **do not merge**. Control source 3a078ff616db005a1353aebe5de203de8aa3527c, v0.16.40-alpha.
No game source, thresholds, fixtures, baselines, ordinary CI or Pages edits.
Run the dedicated workflow on this branch with the repository's pinned Node.
Guard runs the same band/2 world in separate processes with and without observation and rejects a different complete checkpoint fingerprint. No pilot jobs run unless that guard and typecheck pass.
Pilot: eight scenarios, default scenario seed and alpha/beta, original scenario-specific horizons. Early stop only for extinction. Max two parallel independent runners, seeds serial within each runner. Three seeds are for diagnosis, not a balance verdict. Expand to 20 paired seeds per arm after isolating mechanisms.

Artifacts contain per-seed population, births, deaths by cause and age, alive ages, actor-days, daily population and physical stocks, midnight sleep/roof observations, and bounded histories from the three days before every observed death (12 snapshots/day, plus exact terminal state before die). Decision fields come from the actual Brain.score call, not from rescoring the dying actor. Record its tick: a stale decision is not current opportunity. Stops are counted calls, not unique trips; own-band physical stock and food in world are not proof of permission, knowledge or reach. A roof observation means physical geometry, not an admission verdict. Carried food and knowledge of poison are reported separately. Untraced deaths are explicit and must be investigated. Infant is <1 year; children are defined by simulation's isChild. Raw deaths are not rates across unequal horizons.

Use these data to classify avoidable deaths and pick one minimal correction, then use an independent branch/PR and reproduce the defect; do not conclude that removing a stop improves mortality. Compare actual deaths per actor-day, final/minimum population, births, extinction, food opportunity and competing causes. For approval require matched seed cohorts, ordinary gates and no unexplained regressions. No changes to difficulty or birth rates without owner discussion.

Local environment cannot resolve GitHub, so this is prepared for Actions; execution not claimed until results exist.
