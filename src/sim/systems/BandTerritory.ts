/** Territorial claims and their radius are independent of diplomatic standing. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import { MAP_CELL } from '../social/BandMaps.ts';
import { telemetry } from '../core/Telemetry.ts';

/**
 * How far from a band's camp a foreign face counts as an intrusion, M11
 * phase 7b's territory engine.
 *
 * Wider than `ADOPTION_RADIUS`: welcoming a wandering outcast is a
 * doorstep-sized question, but a band should notice strangers camped
 * anywhere within sight of home, not only underfoot.
 */
export const TERRITORY_RADIUS = 40;

/**
 * Mark the cells a people can actually see and work from their camp. The
 * old radius was only a threat heuristic; `marking` turns it into a claim
 * that later trespass and permission checks can name. A cell is added once,
 * in member order, so the claim is deterministic and does not consume the
 * shared planning RNG.
 */
export function markBandTerritory(band: Band, members: Person[]): void {
  if (!members.some(member => !member.isChild && member.captiveOf === null &&
    member.knownTech.has('marking'))) return;
  const claimed = band.claimedCells ??= new Set<string>();
  const points = [{ x: band.homeX, y: band.homeY }, ...members
    .filter(member => !member.isChild && member.captiveOf === null)
    .map(member => ({ x: member.x, y: member.y }))];
  const radiusSq = TERRITORY_RADIUS * TERRITORY_RADIUS;
  for (const point of points) {
    if ((point.x - band.homeX) ** 2 + (point.y - band.homeY) ** 2 > radiusSq) continue;
    const cx = Math.floor(point.x / MAP_CELL);
    const cy = Math.floor(point.y / MAP_CELL);
    const key = `${cx},${cy}`;
    if (claimed.has(key)) continue;
    claimed.add(key);
    telemetry.count('territory_cell_claimed');
  }
}
