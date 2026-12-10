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

Initial run 48421337516 reproduced 14 vs 10, matched canonical/telemetry parity. First decision difference tick 862 actor 16: own hunger 14.3, dependent 47.41, pack 3 earth/6 thatch; control forage score .22888, candidate take score .50743 for exactly 1 berry, retrieved tick 877 and deposited 6 thatch tick 878. No observed child feeding in the nearby transaction interval for that actor. This does not prove later population causality. Post-step death logger was flawed: cleanupDead removes dead NPCs before sim.step returns. Correct only instrumentation by observing the real cleanup boundary and registerBirth, assert ledgers against corpse_left/birth counters and population conservation. No change to code under test, seeds, choices, or fixture threshold.
