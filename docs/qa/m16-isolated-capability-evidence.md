# #182 — controlled capability evidence and permanent regressions

## Validated diagnostic evidence (master 54a34ecb)
- Sowing: run [48399567243](https://github.com/Jonamarti/dynasty_game/actions/runs/48399567243), exact lab 49328890. All three eligible opportunities completed autonomous sowing at tick 90 with four grain debited and ~0.035 soil organic decrease. Six negative controls held; nine clean/observed pairs matched canonical state and telemetry. Earlier failure 48398908000 was a setup error: independently spawned transport fauna, now explicitly removed in lab preparation only.
- Child feeding: run [48399797053](https://github.com/Jonamarti/dynasty_game/actions/runs/48399797053), exact lab 9d791551. Three mothers autonomously fed at tick 16, three berries consumed (not added to child pack), hunger 60.88 to 18.88. Six negative controls held; nine clean/observed pairs matched. Real hunger remains active.

The former standalone diagnostic code is now import-safe callable test tooling.
The new regular Vitest suite defines 18 cases and runs each clean and observed,
including same-process replay and actual physical consequences. A positive
missing outcome now fails. Use normal `npm test` or targeted
`npx vitest run src/sim/__tests__/m16-isolated-capabilities.test.ts`.
Not added to fast initially: 36 short worlds with hashes should be measured
before changing its cost contract. No production code, rates, thresholds,
version, baselines, or existing checks altered. Exact PR CI still required.
Same-process parity is a new assertion, not a prior diagnostic result.

## Coverage boundaries
Sowing is on a prepared field with an actor already supplied; origin of a field
project, procurement, seasonal growth, harvest and storage are distinct tests.
Child feeding concerns a weaned three-year-old and food already in hands,
not fetching from pantry, lactation, or long-term infant survival. Neutralized
unrelated needs and startup module ablations are recorded in the helpers;
neither test orders a character, changes the scorer, or writes an outcome.
