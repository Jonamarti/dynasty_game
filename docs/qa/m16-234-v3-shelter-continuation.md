# #234 V3: shelter return beyond the original observation window

Extend six of the original winter scenes (dry-well negative, doorway positive,
inside thirst and paired low-cold/combined needs) from 80 to 160 real steps.
Prove all 81 canonical boundaries and 80 complete original observation frames
per scene match the pinned original. After tick 80 record actual position,
house admission and route waypoints; report whether building protection resumes,
where the actor was on each stop, and whether it is still alive at the end.
The prefix trace governs earlier thermal effective protection; actual indoor
geometry is a separate observation beginning after tick 80. For a dry negative
do not assume that there was a return to measure. No behavior changes or
forced movements. This separates failure to seek shelter from interrupted
but advancing travel. Do not infer the result of disabling an interruption
from this observation alone.
