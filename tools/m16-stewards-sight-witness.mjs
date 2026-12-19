import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { TERRITORY_RADIUS } from '../src/sim/systems/BandSystem.ts';
import { SCENARIOS, runScenario } from './simcheck.ts';

const [arm, file] = process.argv.slice(2);
assert(['parent','candidate'].includes(arm) && file);
const real = Simulation.prototype.dogSight;
const counts = {
  lookerQueries: 0, pairsOnOwnTerritory: 0, inBareRadius: 0, inEffectiveRadius: 0,
  beyondBareInEffectiveRadius: 0, inTerrainRingAtFullLight: 0, terrainRingOutsideEffective: 0,
};
const examples = { sightings: [], terrainRingOutsideEffective: [] };
let maxTerrainBonus = 0;
Simulation.prototype.dogSight = function () {
  const actualLook = real.call(this);
  // dogSight is only constructed by the production intruder pass.
  const camps = new Map(this.bands.filter(b => !b.outcast).map(b => [b.id, b]));
  const outcast = this.bands.find(b => b.outcast)?.id;
  return looker => {
    const actual = actualLook(looker);
    counts.lookerQueries++;
    const home = camps.get(looker.bandId);
    assert(home);
    const bare = this.config.sightRadius;
    const elevation = this.world.sightBonusAt(looker.x, looker.y);
    maxTerrainBonus = Math.max(maxTerrainBonus, elevation);
    for (const stranger of this.people) {
      if (!stranger.alive || stranger.bandId === looker.bandId || stranger.bandId === outcast) continue;
      const tx = stranger.x - home.homeX, ty = stranger.y - home.homeY;
      if (tx * tx + ty * ty > TERRITORY_RADIUS ** 2) continue;
      counts.pairsOnOwnTerritory++;
      const dx = stranger.x - looker.x, dy = stranger.y - looker.y;
      const square = dx * dx + dy * dy, distance = Math.hypot(dx, dy);
      const accepted = square <= actual * actual;
      const ring = distance > bare && distance <= bare + elevation;
      const row = () => ({tick:this.time.tick,looker:looker.id,stranger:stranger.id,distance,bare,elevation,actual,
        daylight:this.time.daylight,lookerX:looker.x,lookerY:looker.y,strangerX:stranger.x,strangerY:stranger.y});
      if (distance <= bare) counts.inBareRadius++;
      if (accepted) {
        counts.inEffectiveRadius++;
        if (distance > bare) counts.beyondBareInEffectiveRadius++;
        if (examples.sightings.length < 8) examples.sightings.push(row());
      }
      if (ring) {
        counts.inTerrainRingAtFullLight++;
        if (!accepted) {
          counts.terrainRingOutsideEffective++;
          if (examples.terrainRingOutsideEffective.length < 8) examples.terrainRingOutsideEffective.push(row());
        }
      }
    }
    return actual;
  };
};
try {
  const natural = runScenario(SCENARIOS.stewards);
  assert.equal(counts.inEffectiveRadius, natural.telemetry.intruder_sighted ?? 0, 'independent count matches actual sight');
  assert.equal(counts.beyondBareInEffectiveRadius, natural.telemetry.intruder_sighted_beyond_base ?? 0);
  assert.equal(counts.inEffectiveRadius, arm === 'parent' ? 0 : 134);
  const out = { arm, counts, maxTerrainBonus, examples,
    selected: natural.checks.filter(row => row.id === 'hills-see-farther') };
  writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  console.log('STEWARDS_SIGHT_WITNESS '+JSON.stringify(out));
} finally {
  Simulation.prototype.dogSight = real;
}
