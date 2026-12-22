# Headless replay context (#182)

A standalone detailed world with no possessed player may receive a
`headlessFocusBand` from its QA runner. That setting changes re-planning
cadence for other bands. Game checkpoints intentionally do not contain this
runner setting: the ordinary game derives focus from the possessed actor.
The QA wrapper is separate from the checkpoint, not a save-version change.

When checking exact continuation of this specific run, capture and restore
with `tools/headless-replay-checkpoint.ts`, retaining the exact original
band ID (or explicit `null`). Selecting the first band alive at reload may
change the experiment. Keep engine version, configuration, commands and
runtime fixed as usual. This helper is for standalone detailed, headless
experiments only, not for possessed worlds, WorldState or compact/off-map
recipes. Existing fixture cache, CI matrix and browser loading do not use
it or change their focus policies.

Example of why this matters: in an instrumented Millers run on repository
revision `2c3ebc5`, the canonical round-trip at tick 34,200 agreed in both
arms. Reapplying the original runner's band 0 preserved all seven recorded
300-tick samples, including recorded individual needs and actions through
36,000; dropping the runner setting only matched the initial sample. That
is not evidence of a gameplay save defect or of a change to survival policy.
