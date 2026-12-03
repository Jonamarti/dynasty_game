import { defineConfig } from 'vitest/config';

/** A small, explicit rules/determinism gate. `npm test` still runs every integration replay.
 * Keep worlds/cohorts out: rebuilding them per edit caused a 15-minute loop. */
export default defineConfig({
  test: {
    include: [
      'src/sim/__tests__/spatial.test.ts',
      'src/sim/__tests__/determinism.test.ts',
      'src/sim/__tests__/carry.test.ts',
      'src/sim/__tests__/m16-fractional-intake.test.ts',
      'src/sim/__tests__/m16-ground-pile-bounds.test.ts',
      'src/sim/__tests__/m16-pickup-mixed-capacity.test.ts',
      'src/sim/__tests__/m16-75-physical-stow.test.ts',
      'src/sim/__tests__/m16-full-hands-pantry.test.ts',
      'src/sim/ai/__tests__/FoodChoice.test.ts',
      'src/sim/__tests__/m16-known-well.test.ts',
      'src/sim/__tests__/profile-stats.test.ts',
      'src/sim/__tests__/baseline-diff.test.ts',
      'src/sim/__tests__/m16-matrix-baseline-pin.test.ts',
      'src/sim/__tests__/scenario-matrix.test.ts',
      'src/sim/__tests__/m16-unknown-target-witness.test.ts',
      'src/sim/__tests__/m16-chronicle-deed-alias.test.ts',
      'src/sim/__tests__/compact-night-shelter.test.ts',
      'src/sim/__tests__/matrix-diagnostics.test.ts',
      'src/sim/__tests__/matrix-classification.test.ts',
      'src/sim/__tests__/simulation-modules.test.ts',
      'src/sim/__tests__/political-dues-modules.test.ts',
      'src/sim/__tests__/royal-leadership-modules.test.ts',
      'src/sim/__tests__/institutional-justice-scoring.test.ts',
      'src/sim/__tests__/research-lifecycle.test.ts',
      'src/sim/__tests__/raid-capture-scoring.test.ts',
      'src/sim/__tests__/story-transmission.test.ts',
      'src/sim/__tests__/serf-institution.test.ts',
      'src/sim/__tests__/institutional-storage-scoring.test.ts',
      'src/sim/__tests__/institutional-food-accounting.test.ts',
      'src/sim/__tests__/directed-gossip-action.test.ts',
      'src/sim/__tests__/directed-gossip-scoring.test.ts',
      'src/sim/__tests__/scenario-selection.test.ts',
      'src/render/__tests__/pixel-cache.test.ts',
    ],
    maxWorkers: 1,
  },
});
