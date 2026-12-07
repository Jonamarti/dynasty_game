# M16 #167 — real meal outcome evidence

Owner goal: survival decisions and knowledge emerge from experience, not a categorical risk veto. This first slice is deliberately observational, not a revised decision rule or a learning update.

## What is actually measured

The shared detailed `Macros.eatFoodUnit` boundary captures only successful, positive debits. Before physiology and learning it snapshots immediate hunger/thirst, amount, source boundary (pack / previously debited source), plant recognition, an existing positive adverse-food belief and pre-existing poisoning. After the unchanged illness resolution the following mutually exclusive per-food outcome counts are emitted:

| Outcome | Meaning |
| --- | --- |
| no_modelled_risk | Food not in the current physical disease model |
| unassessed | Risky food without an illness RNG supplied; NOT evidence of a favourable roll |
| no_new_illness | The existing risk draw did not cause illness on this meal; may already be sick |
| poisoning_event | Draw caused poisoning or renewed/worsened an existing episode |

Prefix: `meal_outcome_<item>_<outcome>_`. Fields: events, units, pack, source, hunger_before_sum, thirst_before_sum, hunger_relief_sum, thirst_relief_sum, recognised_poison, prior_adverse_belief, already_poisoned. Relief is before minus after, so negative means the need worsened. Mean immediate relief per event = sum / events, not per unit; use actual units for dose accounting. Do not equate absence of a symptom with guaranteed safety or immediate relief with long-term retention. The old `risky_meals_*` equals the sum of assessed risky outcomes, and `poisoned_*` equals poisoning_event, for calls through this boundary. Existing counters and belief updates remain unchanged.

Source is a physical debit distinction, not a complete provenance or intent label. Plant recognition is not an estimate of disease odds; adverse belief is not a verified emergency. This cannot tell whether an alternative was known, achievable or available, or whether the choice was voluntary, delegated or player-directed. Next audit: score/selection/execution links, alternatives and actual consent, compact/offmap/travel intake coverage, then evidence-based learning after both outcomes and a risk-aware policy. Do not revise historical matrix checks or rebalance before controlled opportunities and exact paired results.

No persistence fields, random draws, extra illness checks, decision effects or version increment. Telemetry is opt-in. The actor-record/RNG parity fixture compares identical inputs with observation enabled/disabled. Full exact CI remains required, including runtime and existing checkpoints. No local execution in this session.
