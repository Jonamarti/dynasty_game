# #188 — exact village_with_crafts divergence diagnostic

Original ae45f3706de00a542902fdd7d3bfb8697bc62620; failed candidate efb860e8e13c41db319e0f64dd002128901edee3.
Reproduce the fixture recipe from tools/fixtures.ts, labour/foreman/12000
ticks/minAlive 12, unchanged config and setup. Do not call the throwing
save wrapper: measure the real end-state and preserve the same threshold.
Four separate processes (clean/observed per exact revision), same starting
canonical state, daily and final checkpoint + telemetry observer parity.
Compare first actual selected action/target divergence, pre/post physical
actor, dependent hunger/child state, nearby actual stock withdrawals and
meals, daily population/hunger/health trajectories and observed deaths.
The failing candidate must reproduce 10 alive, control must satisfy >=12.
If not, report mismatch rather than changing the recipe. No tuning or
changes to production, baseline, global matrix gate, fixture minimum.
Only historic exact revisions; after diagnosis, port a scoped candidate
onto current master with #185 and repeat controlled and required CI.
