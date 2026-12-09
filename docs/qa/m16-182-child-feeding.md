# #182 autonomous child feeding pilot — branch only

Base master 54a34ecb1948626c7a96dd0cf292ea0f090a5bb4. No production edits. Fixed seeds feed-parent, m16-care-1,
m16-care-2. Per seed three prepared variants: hungry child + carried food,
hungry child + no food, initially sated child + carried food. Each clean and
observed, 18 executions. Fixed 120 ticks with real hunger rate and actual
health/food consumption, not per-tick hunger pinning. Other need drains and
night sleep neutralized to isolate this short behavior; two adult parents and
one three-year-old weaned dependent, no natural foods/animals/other bands,
no storage or house yet. Use real family registration, engine choice and
ActionSystem; log unrestricted feed/give selection, actor and target,
actual donor debit, recipient hunger relief and pack contents. Require
canonical checkpoint and telemetry parity within each arm. Observe all
negative results; an unexercised positive is not a pass. A sated control
starts below CHILD_FEED_AT and may still express ordinary social actions.
Do not infer starvation protection from a short feeding assay.

Later: independent pantry-fetch+feed, real lactation, multi-day safe-household
care, and five-couple reproduction with real night privacy and fixed cohorts.
Do not modify model fertility, feeding weights or thresholds to pass.
