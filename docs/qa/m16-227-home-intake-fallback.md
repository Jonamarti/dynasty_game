# #227 — narrow wander-only intake fallback (17 Dec 2026)

Independent branch-only experiment on exact #228 candidate `891bab2a`.
The completed [decision witness](https://github.com/Jonamarti/dynasty_game/actions/runs/49852402966)
reproduced seed 2 tick 702, actor 1: thirst 49.1537, positive drink
0.32617, home drive, viable drink, final decision pool only wander 0.04787.
Urgent drinking was false; the cause at this decision is the commitment pool,
not absence of a scored water target. This does not establish a general cause
of mortality or that the water target can be reached.

Test one narrow alternative, not a new global priority: after the existing
#228 suppression of sleep/rest, for an unordered autonomous idle adult with
thirst interruption and known positively scored drink, only if the home-drive
pool contains wander alone and no protected need action is scored, reopen the
existing sorted thirst-answer rows (drink or hydrating eat); reset preferred
drive so the actual selected action saves its proper commitment. Preserve
ordinary choices, other drives, protected threat/care, player/child/orders,
route continuation, weights, work/wake limits and existing choice RNG calls.
No hunger policy, no changes to shelter or physiology. Executor stays authoritative.

The one-decision witness is deliberately restricted to seed 2 actor 1 tick 702
and is not a production policy. Check exact pre-decision checkpoint and raw
inputs, old wander vs new drink; record actual fresh-water execution within
120 ticks without requiring a downstream outcome. Separately run the same
unrestricted eligibility rule on all three original 3,000-tick seeds;
compare clean vs observed full canonical samples, telemetry and final state
within each arm, retain the original #228 control fingerprints. New natural
fingerprints are observations, not acceptance references. Report opportunity
counts and actual drink events, not just offers. No production, gates, version
or historical reference changes; do not merge this experiment. If parity or
control pin fails, do not interpret outcomes. Subsequent independent capability
fixtures, full CI, R13 and matrix evidence are required before any candidate
can be considered for integration.
