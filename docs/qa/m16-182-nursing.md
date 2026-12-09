# #182 — autonomous nursing pilot (branch only)

Current master ae45f3706de00a542902fdd7d3bfb8697bc62620. Reuse the validated family preparation from
9d791551 (feeding experiment), with a 0.25-year-old nursling already held by
the mother; real motherhood/household registration, no food inventory,
full initial adult needs, no other bands/animals/food sources. Both hunger
and thirst evolve naturally; unrelated need drains and night-sleep drive are
neutralized. Startup module ablations unchanged. No actions forced, scorer
edits, resets or synthetic outcomes during observation.

Three predetermined seeds. Four variants: hungry infant (60/0), thirsty
infant (0/60), initially sated (0/0) for 20 ticks, and recurrent care
from 0/0 for 180 ticks. Each clean and observed, 24 runs. The short window
is below the normal hunger-cry interval; the longer run allows naturally
recurring cries. Capture actual autonomous choice, target, every transition
of lastNursedTick, before/after hunger and thirst, maternal hunger, child
pack, exact telemetry and canonical replay parity. Check real full relief,
no per-feed maternal hunger charge, only actual nursing of a crying child,
and no nursing in a short genuinely sated control. Report recurrent care
if at least two completed sessions; no false pass on absence of opportunity.
Other care systems remain active; not testing wet nursing, pickup, shelter,
mother fetching food, interruption of other jobs or long-term survival.
No changes to production, CI acceptance policy, reference or fertility.
