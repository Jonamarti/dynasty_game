/** #182/#200 T1: trials accumulate into a proof — supplied-opportunity
 * version of `trials-accumulate`, whose world form flips on whether a run
 * happened to prove anything at all ("nothing was proven, so nothing was
 * tried more than once"). A person whose `hafting` idea is researched past
 * the prototype threshold, carrying exactly the prototype materials, must
 * autonomously build the first one (materials consumed), and the daily
 * prototype trials must then accumulate proof until the technique is known
 * — several trials, not one lucky roll. `trialChance` is configured to 1 so
 * the fixture runs days instead of weeks; the pass/fail roll itself (skill,
 * insight, intelligence) is the mechanism under test and stays real.
 * Controls: below the prototype threshold nothing is built in the window;
 * at/above it without the materials nothing is built either. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {DEFAULT_CONFIG} from '../core/Config.ts';
import {PROTOTYPE_AT, type Idea} from '../knowledge/Synthesis.ts';
import type {Person} from '../entities/Person.ts';

type Variant = 'build-and-prove' | 'below-threshold' | 'missing-materials';

function trial(variant: Variant) {
  const sim = new Simulation({
    seed: 'm16-trials-t1',
    world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
      wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
      fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
    population: {bands: 1, peoplePerBand: 2, conceptionChance: 0, startingTech: []},
    needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
      coldRate: 0, companyRate: 0, spoilRate: 0},
    knowledge: {...DEFAULT_CONFIG.knowledge, trialChance: 1},
    motivation: {nightSleep: false},
  });
  const members = sim.livingPeople();
  assert.equal(members.length, 2);
  const [person, bystander] = members as [Person, Person];
  const farTile = sim.world.findWalkableNear(2, 2) ?? {x: person.x, y: person.y};
  person.age = 30 * person.daysPerYear;
  person.pregnant = false;
  person.forgetPlans();
  person.clearTarget();
  person.action = 'idle';
  person.actionTimer = 0;
  person.workedTicks = 0;
  person.job = null;
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.equipment = {};
  person.carryContainerCapacity = 0;
  person.armsTaken = 0;
  person.health = 100;
  person.needs.hunger = person.needs.thirst = person.needs.fatigue = person.needs.cold = person.needs.company = 0;
  person.mood.security = 100;
  person.mood.purpose = 0;
  person.curiosityDays = 0;
  person.knownTech.clear();
  person.ideas = [];
  person.skills.knap = 100;
  person.traits.intelligence = 1;
  assert(person.alive && !person.isChild && !person.isPlayer && person.order === null);
  // The second founder is scenery: no ideas, no materials, kept far away.
  bystander.age = 25 * bystander.daysPerYear;
  bystander.forgetPlans();
  bystander.clearTarget();
  bystander.ideas = [];
  bystander.knownTech.clear();
  for (const [id, count] of bystander.inventory.entries()) bystander.inventory.remove(id, count);
  bystander.needs.hunger = bystander.needs.thirst = bystander.needs.fatigue =
    bystander.needs.cold = bystander.needs.company = 0;
  bystander.x = farTile.x;
  bystander.y = farTile.y;

  const idea: Idea = {
    tech: 'hafting', stage: 'researching',
    insight: variant === 'below-threshold' ? 0 : PROTOTYPE_AT,
    story: '', conceivedTick: sim.time.tick, effort: 0, discussedWith: [],
    trials: 0, proof: 0, failedTests: 0, tries: 0,
  };
  person.ideas.push(idea);
  if (variant !== 'missing-materials') {
    // hafting's prototype materials (TECH.hafting.prototype), exactly.
    person.inventory.add('flint', 1);
    person.inventory.add('sticks', 1);
    person.inventory.add('thatch', 1);
  }

  const maxTicks = variant === 'build-and-prove' ? 6000 : 240;
  let prototypeTicks = 0;
  let prototypeOrdered = false;
  let materialsAfterPrototype: Record<string, number> | null = null;
  for (let i = 0; i < maxTicks && idea.stage !== 'proven'; i++) {
    person.needs.hunger = person.needs.thirst = person.needs.fatigue =
      person.needs.cold = person.needs.company = 0;
    person.mood.security = 100;
    person.mood.purpose = 0;
    person.curiosityDays = 0;
    if (Math.hypot(bystander.x - person.x, bystander.y - person.y) < 20) {
      bystander.x = farTile.x;
      bystander.y = farTile.y;
    }
    sim.step();
    if (person.action === 'prototype') {
      prototypeTicks++;
      if (person.order !== null) prototypeOrdered = true;
    }
    if (materialsAfterPrototype === null && idea.stage === 'prototyped') {
      materialsAfterPrototype = {
        flint: person.inventory.count('flint'),
        sticks: person.inventory.count('sticks'),
        thatch: person.inventory.count('thatch'),
      };
    }
  }
  return {person, idea, prototypeTicks, prototypeOrdered, materialsAfterPrototype};
}

describe('M16 T1 prototype trials accumulate to a proof', () => {
  it('builds the first hafting from exact materials, then trials prove it over several trials', () => {
    const r = trial('build-and-prove');
    expect(r.prototypeTicks).toBeGreaterThan(0);
    expect(r.prototypeOrdered).toBe(false);
    expect(r.materialsAfterPrototype).toEqual({flint: 0, sticks: 0, thatch: 0});
    expect(r.idea.stage).toBe('proven');
    expect(r.person.knownTech.has('hafting')).toBe(true);
    expect(r.idea.trials).toBeGreaterThanOrEqual(3);
  });

  it('below the prototype threshold nothing is built', () => {
    const r = trial('below-threshold');
    expect(r.prototypeTicks).toBe(0);
    expect(r.idea.stage).toBe('researching');
    // The flint stays: no prototype consumed materials. (Sticks/thatch are
    // not asserted exactly — incidental consumption unrelated to building
    // is not this control's contract.)
    expect(r.person.inventory.count('flint')).toBe(1);
  });

  it('ready insight without the materials builds nothing', () => {
    const r = trial('missing-materials');
    expect(r.prototypeTicks).toBe(0);
    expect(r.idea.stage).toBe('researching');
  });
});
