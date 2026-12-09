# #182 — autonomous construction supply pilot (branch only)

Base a0d846600a5db4052a171c14b90effb454839f2e. Reuse the validated construction scene from bd7501e4
(run 48411411134; 24 tests passed). Three fixed seeds × four arms ×
clean/observed = 12 cases, 24 actual engine runs. Two healthy adults,
prepared sponsored lean-to, four of ten sticks and all eight thatch already
delivered; six sticks still needed. Empty packs, physically distinct visible
reachable source tile, no hostile fauna or other material sources initially.
Resource regrowth is zero only in this lab. Normal AI, movement, actual
harvesting, pickup, hauling and construction. No player or injected orders,
no per-tick state modifications. Internal NPC orders remain visible and do
not count as unrestricted choice.

Four arms: a real full sticks node (12), scarce node (4), no source, a real
unowned pile with 12 sticks. Fixed 600-tick bound or first completion.
Capture real source debit/pack credit, pack debit/site credit, named
target and unrestricted choices, same actor collecting then delivering,
actual work and completion. No-source and insufficient-source controls
must not fabricate sticks or advance work. Source and site-specific
conservation are strict; total world sticks is reported but not used to
infer loss because other core production/consumption may legitimately act.
Matched canonical state and telemetry parity. Positive missing outcomes
fail the pilot, not accepted as capabilities. No gameplay or baseline edits.
This is acquisition for a known, partially supplied project, not the full
planner-to-proposal-to-sponsor-to-materials chain, and not a test of remote
memory, forests, tool prerequisites, multiple sites or autonomous chief
direction. Follow with those only after this evidence is understood.

Initial run 48412085586: 9/12 green; ground-stocked failed in every seed. The fixture inserted a pile only into arrays/maps, not the static pileHash; rebuildHashes does not rebuild piles. Correct preparation via Simulation.dropAt and require indexed visibility before measurement. Keep seeds, arms, duration, and all test requirements unchanged. No production bug established by the first result.
