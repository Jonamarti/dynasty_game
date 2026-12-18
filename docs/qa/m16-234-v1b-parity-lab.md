# #234 V1b parity lab (branch-only, 2026-12-18)

This experiment checks exact V1a parent `0a3bd8fec5bccb25128c2eeaf7a4c651b0ad9cc3` against exact extraction
`3aea97e2ff898df0c8397c94875916f4aa6ed643` (PR #236), using the unmodified winter recipe at
`a79b3412baab568ecf3e1d64eaf94c9d2bb0d864`. The two clean arms retain natural needs, clock, geometry,
other actors, selection, movement and executor. Run all 14 scenes in both
builds, 80 ticks each, require all 81 canonical checkpoint digests per scene,
same initial geometry, final actor state, ordinary counters and max counters.
No new OBS implementation: both arms are clean; #232/#233 are still separate
drafts. No change to master, gates, thresholds, pins, version, or gameplay.
Artifacts include both raw JSON files and a summary; no success claim until
this run completes. This is a parity test, not a new autonomy policy, not proof
of food/water reach in every scene, and not a demographic cohort.

See the exact [recipe](https://github.com/Jonamarti/dynasty_game/blob/a79b3412baab568ecf3e1d64eaf94c9d2bb0d864/docs/qa/m16-227-observer-winter.md).
