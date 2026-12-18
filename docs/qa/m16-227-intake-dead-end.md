# #227 — retry a proven rest-only decision dead end (experiment)

2026-12-18. Prior observer lab 50390385011: 14/14 exact master/OBS
clean/observed states and telemetry, 3,360 actual ticks. Eight urgent
intake scenes repeatedly excluded positive direct intake rows; high fatigue
scenes with low initial cold retained the same 80-tick sleep interruption
loops. Low-fatigue high-cold control instead selected shelter/home, so this
is NOT a general cold or all-needs fix.

Test a narrow alternative to #228's pre-arbitration suppression, not another
production PR. Use exact combined observer SHA ce867a8c624a7548404695aa62a888a12c11ed2b in both arms.
Extract existing intake wake predicates without changing thresholds or
precedence; control no policy change. Retry only an unrestricted, unordered,
idle adult NPC whose final pool is nonempty and consists exclusively of
sleep/rest, immediate intake wake is true, a pertinent already-positive
direct intake row survives allowed filtering, and no protected need action
or active assailant is present. Food is the scorer's existing carried
target and water an existing scored target in the same land region.
Retain existing sorted intake rows and selection logic, no new RNG,
weights, target search, temperature or movement rule. A drink route
still requires successful physical arrival; positive food can still
be risky according to existing rules. Do not equate retries with relief.
No global change to sleep, work, refuge, exploration, care or thirst policy.

14 identical prepared winter scenes from the completed experiment,
80 ticks, control/retry each clean/observed (4,480 planned ticks).
Exact paired checkpoint, regular telemetry and final-state parity within
each arm; compare actual meals/water and stops between arms. Log the old
final row indexes and reason at a real retry; verify selected row membership
and absence of recorded protected/restricted overrides. These fixtures
do not by themselves prove all care, danger, unavailable resource,
player, child or ordered negative controls; add separate directed tests
before considering production integration. Low-fatigue shelter/home and
no-staged-intake controls may remain unresolved; do not broaden on the
basis of that alone. The extra helper and trace fields are applied as
temporary exact-anchor source overlays only during the workflow. No
committed game behavior, master change, version bump, gate or R13 change.
Candidate not merged. Inspect actual results before drawing conclusions.
