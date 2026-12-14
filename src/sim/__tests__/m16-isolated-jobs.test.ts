/** #182/#200 T1: a job biases its holder's scorer toward the job's verbs —
 * not "holders spent more time than others over a world run"
 * (`jobs-bias-work`, which flips on sample size alone). Two identical people
 * (traits equalised, needs zeroed, equidistant from the same flint node)
 * must score `gather` in the exact `JOB_BIAS_UP` ratio when one holds the
 * forager job, and the guard job must produce autonomous `patrol` choices
 * (and movement) that a jobless control never makes. The ratio assertion is
 * the check's own arithmetic (`Brain.add`: ×1.3 for the job's work verbs,
 * ×0.85 for other work verbs, ×1 with no job), measured through the real
 * scorer's published rows rather than a world trajectory. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {SKILLS, TRAITS, type Person} from '../entities/Person.ts';
import {lastScores} from '../ai/Brain.ts';
import {DEFAULT_CONFIG} from '../core/Config.ts';

function equalise(p: Person): void {
  p.age = 25 * p.daysPerYear;
  p.pregnant = false;
  p.forgetPlans();
  p.clearTarget();
  p.action = 'idle';
  p.actionTimer = 0;
  p.workedTicks = 0;
  p.job = null;
  for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
  p.equipment = {};
  p.carryContainerCapacity = 0;
  p.armsTaken = 0;
  p.health = 100;
  p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = p.needs.company = 0;
  p.mood.security = 100;
  p.mood.purpose = 0;
  p.curiosityDays = 0;
  for (const trait of TRAITS) p.traits[trait] = 0.5;
  for (const skill of SKILLS) p.skills[skill] = 50;
  assert(!p.isChild && !p.isPlayer && p.order === null);
}

const BASE_CONFIG = {
  world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
    wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 12, deadwood: 0, reedBeds: 0, clayBanks: 0,
    fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
  needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
    coldRate: 0, companyRate: 0, spoilRate: 0},
  motivation: {nightSleep: false},
} as const;

describe('M16 T1 job bias', () => {
  it('a forager scores gather at JOB_BIAS_UP times an identical jobless peer', () => {
    const sim = new Simulation({seed: 'm16-jobs-t1', ...BASE_CONFIG,
      heightSight: 0, light: {...DEFAULT_CONFIG.light, enabled: false},
      population: {bands: 1, peoplePerBand: 2, conceptionChance: 0}});
    const members = sim.livingPeople();
    assert.equal(members.length, 2);
    const [holder, peer] = members as [Person, Person];
    for (const p of members) equalise(p);

    // Equidistant dry tiles on opposite sides of a real flint node.
    const node = sim.nodes.find(n => n.kind === 'flint' && !n.depleted);
    assert(node, 'a flint node exists in the fixture world');
    let placed: {a: {x: number; y: number}; b: {x: number; y: number}} | null = null;
    for (let d = 2; d <= 6 && !placed; d++) {
      for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) {
        const a = {x: node.x - dx, y: node.y - dy};
        const b = {x: node.x + dx, y: node.y + dy};
        if (sim.world.inBounds(a.x, a.y) && sim.world.inBounds(b.x, b.y) &&
            sim.world.isWalkable(a.x, a.y) && sim.world.isWalkable(b.x, b.y) &&
            !sim.world.isWater(a.x, a.y) && !sim.world.isWater(b.x, b.y) &&
            sim.world.sameRegion(a.x, a.y, node.x, node.y) &&
            sim.world.sameRegion(b.x, b.y, node.x, node.y)) {
          placed = {a, b};
          break;
        }
      }
    }
    assert(placed, 'equidistant dry tiles around the node');
    holder.x = placed.a.x;
    holder.y = placed.a.y;
    peer.x = placed.b.x;
    peer.y = placed.b.y;
    holder.job = 'forager';
    sim.peopleHash.rebuild(sim.people);

    let holderScore: number | null = null;
    let peerScore: number | null = null;
    for (let i = 0; i < 40 && (holderScore === null || peerScore === null); i++) {
      holder.x = placed.a.x;
      holder.y = placed.a.y;
      peer.x = placed.b.x;
      peer.y = placed.b.y;
      for (const p of members) {
        p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = p.needs.company = 0;
        p.mood.security = 100;
        p.mood.purpose = 0;
        p.curiosityDays = 0;
      }
      sim.step();
      // Same-tick captures only: scores from different ticks are not the
      // controlled comparison this ratio claims to be.
      const h = lastScores.get(holder.id)?.find(s => s.id === 'gather')?.score ?? null;
      const pScore = lastScores.get(peer.id)?.find(s => s.id === 'gather')?.score ?? null;
      if (h !== null && pScore !== null) {
        holderScore = h;
        peerScore = pScore;
      }
    }
    assert(holderScore !== null && peerScore !== null && peerScore > 0,
      'both identical people were offered gather');
    expect(holderScore / peerScore).toBeCloseTo(1.3, 5);
  });

  it('a guard autonomously patrols; the same person with no job never does', () => {
    const patrolTrial = (withJob: boolean) => {
      const sim = new Simulation({seed: 'm16-jobs-patrol', ...BASE_CONFIG,
        population: {bands: 1, peoplePerBand: 2, conceptionChance: 0}});
      const members = sim.livingPeople();
      assert.equal(members.length, 2);
      const [guard, other] = members as [Person, Person];
      for (const p of members) equalise(p);
      const farTile = sim.world.findWalkableNear(2, 2) ?? {x: other.x, y: other.y};
      other.x = farTile.x;
      other.y = farTile.y;
      if (withJob) guard.job = 'guard';
      const start = {x: guard.x, y: guard.y};
      let patrolTicks = 0;
      let ordered = false;
      for (let i = 0; i < 160; i++) {
        guard.needs.hunger = guard.needs.thirst = guard.needs.fatigue =
          guard.needs.cold = guard.needs.company = 0;
        guard.mood.security = 100;
        if (Math.hypot(other.x - guard.x, other.y - guard.y) < 20) {
          other.x = farTile.x;
          other.y = farTile.y;
        }
        sim.step();
        if (guard.action === 'patrol') {
          patrolTicks++;
          if (guard.order !== null) ordered = true;
        }
      }
      return {patrolTicks, ordered, moved: Math.hypot(guard.x - start.x, guard.y - start.y)};
    };

    const held = patrolTrial(true);
    expect(held.patrolTicks).toBeGreaterThan(0);
    expect(held.ordered).toBe(false);
    expect(held.moved).toBeGreaterThan(1);

    const none = patrolTrial(false);
    expect(none.patrolTicks).toBe(0);
  });
});
