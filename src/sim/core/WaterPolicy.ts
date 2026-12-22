import { isWell, type Building } from '../entities/Building.ts';
import type { World } from './World.ts';

/** The state required by both the existing offer lookup and physical drinking.
 * A well has no private use permission under the current water rule. A
 * remembered location does not itself establish that the well is operational.
 * Callers own the distinction between perceived and authoritative facts. */
export function operationalWell(building: Pick<Building, 'complete' | 'ruined' | 'def'>): boolean {
  return building.complete && !building.ruined && isWell(building.def);
}

export type WaterRequest = 'fresh' | 'salt';
export type WaterArrival =
  | { readonly scope: 'arrival'; readonly status: 'admissible'; readonly source: 'shore' | 'well'; readonly reason: null }
  | { readonly scope: 'arrival'; readonly status: 'risky'; readonly source: 'salt'; readonly reason: 'salt_water' }
  | { readonly scope: 'arrival'; readonly status: 'physically_impossible'; readonly source: null; readonly reason: 'no_water' };

const SHORE: WaterArrival = Object.freeze({ scope: 'arrival', status: 'admissible', source: 'shore', reason: null });
const WELL: WaterArrival = Object.freeze({ scope: 'arrival', status: 'admissible', source: 'well', reason: null });
const SALT: WaterArrival = Object.freeze({ scope: 'arrival', status: 'risky', source: 'salt', reason: 'salt_water' });
const MISSING: WaterArrival = Object.freeze({ scope: 'arrival', status: 'physically_impossible', source: null, reason: 'no_water' });

/** Physical gate at the actor's CURRENT position, only after travel arrives.
 * Do not ask this from Brain to judge a distant offer: neither visible reach
 * nor the result of a future route can be inferred from this sample.
 *
 * Retains the exact legacy rounded radius (movement's 0.6-tile arrival can
 * leave the rounded person one tile off the shore), source priority and
 * explicit salt target. No telemetry, mutation or RNG. The executor alone
 * records a well hit, a real drink or a refusal. */
export function evaluateWaterArrival(
  request: WaterRequest, x: number, y: number,
  world: Pick<World, 'isDrinkingWater' | 'isSaltWater'>,
  buildings: Iterable<Pick<Building, 'complete' | 'ruined' | 'def' | 'contains'>>,
): WaterArrival {
  const cx = Math.round(x);
  const cy = Math.round(y);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (request === 'salt' ? world.isSaltWater(cx + dx, cy + dy) : world.isDrinkingWater(cx + dx, cy + dy)) {
        return request === 'salt' ? SALT : SHORE;
      }
    }
  }
  if (request === 'salt') return MISSING;
  // Preserve the executor's existing well search and iteration order. A
  // separate spatial-owner migration requires its own parity evidence.
  for (const building of buildings) {
    if (operationalWell(building) && building.contains(x, y, 2)) return WELL;
  }
  return MISSING;
}
