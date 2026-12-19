# #234: remembered quarry species and the millers regression

The shelter experiment changes NPC position/fatigue; it does not change
knowledge rules. A paired release of the original defect
([CI 50497707733](https://github.com/Jonamarti/dynasty_game/actions/runs/50497707733))
ran the unchanged 36,000-tick millers scenario on the same head, with shelter
entry off and on. First divergent observed shelter action: tick 4694, actor
14, moving toward the room rather than recovering fatigue outside. Later, at
ticks 23817 and 26096, two separate actors used remembered hare positions to
select living deer beyond current sight. The marker lookup allowed any prey
species; the actual evidence check correctly required the target species.

The candidate changes only that fallback: a selected remote prey must match
the remembered marker's species. Visible animals remain valid independent of
memory, including a different species. Same-region and distance checks are
unchanged; no new sensing, paths, memory writes, coefficients or RNG calls.
A nearby but mismatched animal must not steal a matching choice, or turn a
stale memory into a chase. This does not claim matching herd identity within
one species, or fix route reachability/perception outside this lookup.

The separate comparison reruns millers with shelter off/on, asserting no
unknown targets in either and that the on scenario still answers cold. The
ordinary PR matrix still applies. Neither run authorizes automatic shelter
activation, a baseline re-pin, or extrapolation to other regressions.
