/** Headless-only observation of the detailed midnight conception contract.
 * Observe actual geometry, admission and privacy independently of roofTonight.
 * Sample at shareTheHearth entry, not before the daily step rebuilds occupancy
 * and updates needs/wounds. Count actual new conceptions at the life call.
 * No global hook, extra RNG, game state, or persisted field. */
import type { Simulation } from '../src/sim/core/Simulation.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import { hasRoomFor } from '../src/sim/ai/Occupancy.ts';
import { isUnderRoof, type LifeContext, type LifeSystem } from '../src/sim/systems/LifeSystem.ts';

type NightWorld = Pick<Simulation, 'people' | 'peopleHash' | 'buildingsById' | 'buildingAt'>;
export interface ConceptionNightSample {
  tick: number;
  roofs: ReadonlyMap<number, number>;
}
export interface ConceptionObservation {
  total: number;
  roofless: number;
}

/** Read the physical prerequisites, not the high-level conception roof gate. */
export function sampleConceptionRoofs(world: NightWorld): Map<number, number> {
  const roofs = new Map<number, number>();
  for (const person of world.people) {
    if (!person.alive || (person.action !== 'sleep' && person.action !== 'rest')) continue;
    const roof = person.action === 'sleep'
      ? person.targetBuildingId === null ? undefined : world.buildingsById.get(person.targetBuildingId)
      : world.buildingAt(person.x, person.y);
    if (!roof || world.buildingsById.get(roof.id) !== roof || !roof.complete || roof.ruined ||
        roof.def.places === undefined || roof.def.shelter <= 0 ||
        !isUnderRoof(roof, person.x, person.y) || !hasRoomFor(roof, person, world.peopleHash)) continue;
    if (person.action === 'rest') {
      const intruder = world.peopleHash.queryRadius(roof.centerX, roof.centerY,
        Math.max(roof.def.width, roof.def.height)).some(other =>
          other.alive && other.id !== person.id && other.id !== person.spouseId &&
          other.action !== 'sleep' && isUnderRoof(roof, other.x, other.y));
      if (intruder) continue;
    }
    roofs.set(person.id, roof.id);
  }
  return roofs;
}

export function hasObservedSharedRoof(
  sample: ConceptionNightSample | null, tick: number, motherId: number, fatherId: number | null,
): boolean {
  if (!sample || sample.tick !== tick || fatherId === null) return false;
  const roof = sample.roofs.get(motherId);
  return roof !== undefined && roof === sample.roofs.get(fatherId);
}

type ShareInternals = { shareTheHearth(): void; lifeSystem: LifeSystem };
type LifeInternals = { tryConceive(mother: Person, ctx: LifeContext): void };

function restoreMethod(target: object, key: string, previous: PropertyDescriptor | undefined): void {
  if (previous) Object.defineProperty(target, key, previous);
  else Reflect.deleteProperty(target, key);
}

/** Only the existing daily-step boundary is instrumented by the caller.
 * Local instance hooks are removed even if a step throws; no other simulation
 * or profiler is affected. Conceptions in detached travellers are not local
 * scenario events. A missing/stale physical sample for a local conception is
 * a violation, not a pass. */
export function stepWithConceptionObservation(sim: Simulation, watch: ConceptionObservation): void {
  const core = sim as unknown as ShareInternals;
  const life = core.lifeSystem as unknown as LifeInternals;
  const share = core.shareTheHearth;
  const conceive = life.tryConceive;
  if (typeof share !== 'function' || typeof conceive !== 'function') {
    throw new Error('Conception observer: detailed midnight hooks unavailable');
  }
  const shareOwn = Object.getOwnPropertyDescriptor(core, 'shareTheHearth');
  const conceiveOwn = Object.getOwnPropertyDescriptor(life, 'tryConceive');
  let sample: ConceptionNightSample | null = null;
  try {
    Object.defineProperty(core, 'shareTheHearth', {
      configurable: true, writable: true, enumerable: false,
      value: function(this: ShareInternals): void {
        sample = { tick: sim.time.tick, roofs: sampleConceptionRoofs(sim) };
        share.call(this);
      },
    });
    Object.defineProperty(life, 'tryConceive', {
      configurable: true, writable: true, enumerable: false,
      value: function(this: LifeInternals, mother: Person, ctx: LifeContext): void {
        const wasPregnant = mother.pregnant;
        conceive.call(this, mother, ctx);
        if (wasPregnant || !mother.pregnant || !sim.people.includes(mother)) return;
        watch.total++;
        if (!hasObservedSharedRoof(sample, ctx.tick, mother.id, mother.pregnantBy)) watch.roofless++;
      },
    });
    sim.step();
  } finally {
    restoreMethod(life, 'tryConceive', conceiveOwn);
    restoreMethod(core, 'shareTheHearth', shareOwn);
  }
}
