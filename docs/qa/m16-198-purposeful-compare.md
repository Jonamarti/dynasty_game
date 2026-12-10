# #198 exact capacity patch with actual timber demand

Control 4499bffd7c3f7e58e761c65106d9cf165e02aed3, experimental candidate f16cef4db6b8f2a99d873799b9dad15168c774ed (only exact old #199
Brain import and material target filter transplanted, no other changes).
Identical lab from 07a8f455e3c26d53c3045e1e57d11ad87adbd5eb, 15 cases per arm, 60 real engine replays,
same 3 seeds, 5 variants, actual decisions, transaction ledgers, wood
conservation, known recipe, 660 tick bound. Require all physical and
parity assertions and prepared/negative controls in both versions.
Reproduce the observed control results from 48523563074. Report raw-to-craft
and raw-to-felling as outcomes, not a pass from green diagnostics.
No gameplay tuning, reference change, or merge request. Current master
player construction fixes preserved in both arms. Compare capacity effects
first, then decide separately whether purposeful acquisition needs work.
