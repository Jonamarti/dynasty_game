# #182 — autonomous adult defence pilot (branch only)

Base a0d846600a5db4052a171c14b90effb454839f2e. Three predetermined seeds; four conditions (hostile and
strong defender, hostile and weak defender, neutral without order, hostile
without order) and two replay modes, 24 runs. Two real bands of two adults
each; spouses start outside the encounter radius. Equal adult age, health,
temper; fight skill controlled (raider 30, defender 90 or 0), dry traversable
ground, needs neutralized at startup, no resources or other threats.
A hostile raider begins an ordinary attack on its last wind-up tick;
only the stimulus actor has an order. The real executor must land the
first blow, write harm history, and emit the deed. No defender orders,
synthetic damage or threat flags, imposed action, or score change.

Window 60 ticks (existing 40-tick threat window plus 20), fixed prior to
execution. Capture each actual blow and its damage, first unrestricted
capable defender decision with actual assailant, attack target or flight
source, true counterblow or movement away, and interruptions/telemetry.
Either defence or retreat is a legitimate response; the relative power
arms test the decision, not a mandated verb. Report an absent stimulus
or opportunity separately from a failed response. Neutral arm checks
unjustified aggression/flight; hostile arm without order is descriptive,
not a blanket ban on spontaneous conflict. Same-build canonical and
telemetry parity for each of 12 pairs. Diagnostic workflow, not a merge
gate: negative or unexercised positive is not an approval.

This does not test autonomous initiation of war, collective defence,
rescuing a child, or victory. Later isolate those behaviours and committed
work interruption, then combine with survival/kin care. No production,
reference, config defaults or RNG changes.
