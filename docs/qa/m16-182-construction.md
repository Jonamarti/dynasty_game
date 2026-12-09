# #182 isolated construction pilot (branch only)

Base a0d846600a5db4052a171c14b90effb454839f2e. Three fixed seeds, eight cases each, 24 test cases and 48
same-process replays. Use actual construction planner and physical world
placement, real autonomous Brain and ActionSystem for work, real removal
and cancellation ledger. No production changes. Separate the three questions:

1. Planner capability, direct calls at explicit policy day 0: lack of roof
   causes a covered lean-to proposal, with sufficient existing roof no
   additional shelter project is needed. This is NOT a daily scheduler
   integration test.
2. Actual Simulation.step for a prepared sponsored lean-to, two adults with
   build skill 80 and unrelated need drains zero. All materials already
   delivered versus missing sticks. Require unrestricted build selection,
   actual work, completion and per-action delivered material ledger, or no progress without sticks.
   Other legitimate core production (e.g. cut grass) need not preserve total
   world stocks over 600 ticks; cancellation must preserve them exactly at
   the removal boundary.
   Fixed bound 600 ticks, positive stops at completion. This deliberately does
   not prove autonomous procurement, multi-building coordination or first
   project through completion in one experiment.
3. Direct planner calls at days 0/3/6/9, using the real retirement callback:
   unchanged NPC site retired day 6, work or delivered materials advance the
   marker at day 3 and protect it until day 9, player-marked site protected
   until explicit cancellation. Preparation increments model work/delivery
   between planner calls; do not claim nine days of engine steps. Exact
   per-material refund, location, stock, removal/index and sponsor notice.
   No artificial change to the six-day stale policy or default gameplay.

Same-build canonical and telemetry parity in all cases. Branch-only workflow
to obtain focused evidence; no merge or promotion until validated.
Next: actual planner-to-sponsor-to-procurement-to-completion chain, field
initiation and complex project cooperation; preserve cancellation regressions.
