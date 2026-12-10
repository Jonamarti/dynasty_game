# #198: exact raw-material supply comparison

Control e37ace0fb821f5c040e27450aa2c09a529ee3b79, candidate 715da4611edf7d3916f01a00a1bda94f2f9e350c, validated original lab bf416d648e64a616921f14efe8feb18984ea4b18.
Repeat all 18 original cases per revision, each with normal and observed
replay: 72 simulations, 660 ticks per simulation, same setup, seeds, real
effects and outcome assertions. Only additional reporting differentiates
blocked choices where overall pack space remains from total-load blockage.
The comparison must reproduce control 15/18 passed, 9/12 successful positives,
150 blocked decisions. Candidate may still have missing positive outcomes;
accept diagnostic completion only if all failures are the specific missing
craft outcome, never fixture, parity, physical conservation or control
failures. No production, reference, seed, score, or threshold changes.

Do not infer that fewer capacity errors fix recipe motivation; do not
require the candidate to manufacture tools in every scenario. The exact
old candidate remains blocked by R13 fingerprints and global matrices.
This comparison is not approval for merging it onto newer master.
