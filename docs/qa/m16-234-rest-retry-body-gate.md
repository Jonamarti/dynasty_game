# #234 V4 · Existing body gate vs observed sleep retries

This follow-up turns on the already-existing optional body admission gate
only in new lab worlds, paired with the same seed and all existing limits.
It exercises exact ordinary execution, not a synthetic blocker or a retry
timer. Compare actual fresh-water effects, fatigue recovery, repeated
first-tick stops and unchanged scenario predicates. It can reduce rejected
sleep without improving hydration; do not conclude success from only lower
retry counts. Each arm proves trace instrumentation parity independently.
Nothing changes in runtime source, saves, the default gate or thresholds.
