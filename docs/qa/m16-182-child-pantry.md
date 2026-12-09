# #182 — dependent-driven pantry acquisition pilot (branch only)

Current master ae45f3706de00a542902fdd7d3bfb8697bc62620. Derives the already successful weaned-child fixture
from run 48399797053, but all packs begin empty and food (24 berries when
stocked) exists only in one real, complete, same-band stockpile. Parents and
child start on its walkable centre to remove navigation as a confounder.
Three predeclared seeds, four conditions (hungry child/stocked, hungry
child/empty, sated child/stocked, hungry mother/sated child/stocked), two
modes; 24 executions of 180 ticks. Real hunger remains active, other unrelated
need drains neutralized. No forced orders, score changes or per-tick resets.
Record exact score outputs without a second score call, actual unrestricted
choice, withdrawals (debit=received), subsequent feeding of dependent by
same actor, self meals, and clean/observed canonical and telemetry parity.
No broad inference about long-term care. A missing positive is explicitly
not-demonstrated; diagnostic workflow status alone is not proof of capability.

Suspected source gap in Brain.ts: forage considers familyFoodDrive and the
real dependentHunger callback; the ordinary larder branch currently requires
carried < own hunger && own hunger >25. A sated parent may therefore see a
hungry dependent but offer no take even next to stocked pantry. Confirm with
actual scored decisions and the self-hunger positive control before changing
gameplay. No code change in this branch.
