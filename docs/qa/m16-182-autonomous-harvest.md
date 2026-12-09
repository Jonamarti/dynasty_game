# #182 autonomous harvest pilot — branch only

Built on the proposed permanent-test helper at f4578cacdfb88d764183e3b5643797de11b66770, no gameplay changes.
Same three fixed farming seeds, positive ready crop with knowledge, unripe
negative, ready crop without farming knowledge (intentional positive: the
executor has a knowledge floor so a ready crop is harvestable by non-farmers).
Three variants x two modes x three seeds = 18 executions. Prepared crop and
empty packs, same safe controlled farm setting as sowing; no order, score edit,
or synthetic effect during the measured interval. Stop on first harvest or
440 ticks (4 normal harvest work lengths). Compare actual free capacity,
grain into pack, remainder on ground, total produced, soil nutrient cost,
chosen action and canonical/telemetry parity. A positive with no harvest
remains not-demonstrated. This is diagnostic only, not a merge gate. No claim
about field creation, growth across a season, or storage. Branch inherits the
pending test-only PR #186 tooling; do not merge this diagnostic workflow.
