/** #182/#200 T1: a witnessed property deed, through the real emit path, moves
 * its witness to intervene autonomously — and only while the memory is fresh.
 * Unlike `defence.test.ts`, which sets `caughtId` directly, these fixtures go
 * through `SocialSystem.emit` (the only writer of caught state in the game):
 * the offender commits a theft against band 0's property in the witness's
 * sight, and the witness must then choose the ladder rung themselves.
 * No orders are given; the offender is kept in sight by the fixture, exactly
 * as the existing rung tests already do. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {caughtOffender, CAUGHT_MEMORY} from '../social/Defence.ts';
import type {Person} from '../entities/Person.ts';

const SMALL = {
  seed: 'm16-intervene-t1',
  world: {width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4},
  population: {bands: 2, peoplePerBand: 4},
};

function settled(person: Person): void {
  person.needs.hunger = 0;
  person.needs.thirst = 0;
  person.needs.cold = 0;
  person.needs.fatigue = 0;
  person.needs.company = 0;
  // Calm, as in defence.test.ts: the defence of the ground needs fear, and
  // these fixtures are about the rung that does not.
  person.mood.security = 100;
}

function adultOf(sim: Simulation, band: number, index: number): Person {
  const person = sim.livingPeople().filter(p => p.bandId === band && !p.isChild)[index];
  assert(person, `band ${band} adult ${index} exists`);
  return person!;
}

/** A sim stepped a few ticks, with `witness` having just seen `offender`
 * steal from band 0's property through the real emit/witness path. */
function witnessedTheft(offenderBand: number, inSight: boolean) {
  const sim = new Simulation(SMALL);
  for (let i = 0; i < 5; i++) sim.step();
  const owner = adultOf(sim, 0, 0);
  const offender = offenderBand === 0 ? adultOf(sim, 0, 1) : adultOf(sim, 1, 0);
  settled(owner);
  if (inSight) {
    offender.x = owner.x + 3;
    offender.y = owner.y;
  } else {
    const corners = [{x: 2, y: 2}, {x: 61, y: 2}, {x: 2, y: 61}, {x: 61, y: 61}];
    corners.sort((a, b) =>
      Math.hypot(b.x - owner.x, b.y - owner.y) - Math.hypot(a.x - owner.x, a.y - owner.y));
    offender.x = corners[0]!.x;
    offender.y = corners[0]!.y;
    assert(Math.hypot(offender.x - owner.x, offender.y - owner.y) > sim.config.sightRadius + 2,
      'offender starts out of the witness sight');
  }
  sim.peopleHash.rebuild(sim.people);
  sim.social.emit('theft', offender, null, 0.5, sim.time.tick, sim.peopleHash,
    sim.config.sightRadius, true, 0);
  return {sim, owner, offender};
}

type InterventionAction = 'warn' | 'restrain' | 'call_for_help' | 'attack';

/** Step the world with the offender kept beside the witness, recording every
 * autonomous intervention choice the witness makes against them. */
function watchInterventions(sim: Simulation, owner: Person, offender: Person, maxTicks: number) {
  const chosen: InterventionAction[] = [];
  let ordered = false;
  for (let i = 0; i < maxTicks; i++) {
    settled(owner);
    if (owner.order !== null) ordered = true;
    offender.x = owner.x + 1;
    offender.y = owner.y;
    sim.step();
    if (owner.order !== null) ordered = true;
    const action = owner.action;
    if ((action === 'warn' || action === 'restrain' || action === 'attack') &&
        owner.targetPersonId === offender.id) chosen.push(action);
    if (action === 'call_for_help') chosen.push(action);
    if (offender.heldBy === owner.id) break;
    if (owner.warnedOffId === offender.id && action !== 'warn') break;
  }
  return {chosen, ordered};
}

describe('M16 T1 watched intervention (real deed, autonomous choice, real execution)', () => {
  it('warns off an outsider caught stealing from their people, and the warning lands', () => {
    const {sim, owner, offender} = witnessedTheft(1, true);
    expect(caughtOffender(owner, sim.time.tick)).toBe(offender.id);

    const {chosen, ordered} = watchInterventions(sim, owner, offender, 90);
    expect(ordered).toBe(false);
    expect(chosen).toContain('warn');
    expect(owner.warnedOffId).toBe(offender.id);
    expect(offender.memory.all().some(m => m.type === 'threaten' && m.actorId === owner.id)).toBe(true);
  });

  it('holds back one of their own caught stealing, and the hold lands', () => {
    const {sim, owner, offender} = witnessedTheft(0, true);
    expect(caughtOffender(owner, sim.time.tick)).toBe(offender.id);
    // One-sided fixtures so the autonomous choice is the thing under test,
    // not the struggle roll: practised holder, barely-standing offender
    // (the same device as `holding somebody back` in defence.test.ts).
    owner.skills.fight = 100;
    offender.health = 5;

    const {chosen, ordered} = watchInterventions(sim, owner, offender, 120);
    expect(ordered).toBe(false);
    expect(chosen).toContain('restrain');
    expect(offender.heldBy).toBe(owner.id);
  });

  it('does not intervene once the caught memory has expired', () => {
    const {sim, owner, offender} = witnessedTheft(1, true);
    expect(caughtOffender(owner, sim.time.tick)).toBe(offender.id);
    // Age the memory past CAUGHT_MEMORY: the same state a witness is in
    // 121 ticks after the deed, without stepping two hours of world.
    owner.caughtTick = sim.time.tick - CAUGHT_MEMORY - 1;
    expect(caughtOffender(owner, sim.time.tick)).toBeNull();

    const {chosen, ordered} = watchInterventions(sim, owner, offender, 40);
    expect(ordered).toBe(false);
    expect(chosen).not.toContain('warn');
    expect(chosen).not.toContain('restrain');
    expect(chosen).not.toContain('attack');
  });

  it('does not intervene in a theft nobody in their band saw', () => {
    const {sim, owner, offender} = witnessedTheft(1, false);
    expect(caughtOffender(owner, sim.time.tick)).toBeNull();

    // Bringing the thief into sight afterwards must not invent a memory:
    // the ladder starts from having seen the deed, nothing else.
    const {chosen, ordered} = watchInterventions(sim, owner, offender, 40);
    expect(ordered).toBe(false);
    expect(chosen).not.toContain('warn');
    expect(chosen).not.toContain('restrain');
    expect(chosen).not.toContain('attack');
    expect(caughtOffender(owner, sim.time.tick)).toBeNull();
  });
});
