/** #182/#200 T1: teaching a child is a supplied-opportunity capability, not
 * "at least 5 lessons in a world run" (`children-are-taught`). An elder
 * parent who knows a prerequisite-free technique (`cordage`, requires [])
 * beside their child must autonomously choose `teach` (the `teach_child`
 * scorer, rewritten to `teach` in setup) and the lesson must land through
 * `KnowledgeSystem.teach` — the child ends up knowing the technique.
 * Controls: a teacher who knows nothing teachable, a child who already
 * knows it, and a teacher whose only technique needs a prerequisite the
 * child does not have (`hafting` requires `cordage`) must produce no lesson
 * toward that child. Needs rates are zero so the only thing changing over
 * the fixture is the teaching itself (repeat lessons are the mechanic:
 * a failed roll is retried, by design). */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import type {Person} from '../entities/Person.ts';

type Variant = 'parent-teaches' | 'teacher-knows-nothing' | 'child-already-knows' | 'missing-prerequisite';

function trial(variant: Variant) {
  const sim = new Simulation({
    seed: 'm16-teach-t1',
    world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
      wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
      fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
    population: {bands: 1, peoplePerBand: 2, conceptionChance: 0, startingTech: []},
    needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
      coldRate: 0, companyRate: 0, spoilRate: 0},
    motivation: {nightSleep: false},
  });
  const members = sim.livingPeople();
  assert.equal(members.length, 2);
  const [teacher, child] = members as [Person, Person];

  for (const p of members) {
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
    p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = p.needs.company = 0;
    p.mood.security = 100;
    p.knownTech.clear();
    assert(p.alive && !p.isPlayer && p.order === null);
  }
  // An elder parent with strong teaching disposition: the `teach_child`
  // scorer's own terms (age urgency, tradition, kinship, skill).
  teacher.age = 65 * teacher.daysPerYear;
  teacher.skills.teach = 100;
  teacher.traits.tradition = 1;
  child.age = 8 * child.daysPerYear;
  child.traits.intelligence = 1;
  child.motherId = teacher.id;
  assert(teacher.isElder && child.isChild, 'fixture roles by life stage');

  if (variant === 'parent-teaches') teacher.knownTech.add('cordage');
  if (variant === 'child-already-knows') {
    teacher.knownTech.add('cordage');
    child.knownTech.add('cordage');
  }
  if (variant === 'missing-prerequisite') teacher.knownTech.add('hafting');

  // Adjacent connected dry tiles near wherever the founders stand.
  const home = {x: Math.floor(teacher.x), y: Math.floor(teacher.y)};
  teacher.x = home.x;
  teacher.y = home.y;
  child.x = home.x + 1;
  child.y = home.y;
  assert(sim.world.isWalkable(child.x, child.y) && !sim.world.isWater(child.x, child.y),
    'child tile is dry land');
  sim.peopleHash.rebuild(sim.people);

  let teachTicks = 0;
  let teachOrdered = false;
  const maxTicks = variant === 'parent-teaches' ? 900 : 240;
  for (let i = 0; i < maxTicks && (variant !== 'parent-teaches' || !child.knownTech.has('cordage')); i++) {
    if (Math.hypot(child.x - teacher.x, child.y - teacher.y) > 3) {
      child.x = teacher.x + 1;
      child.y = teacher.y;
    }
    teacher.needs.hunger = teacher.needs.thirst = teacher.needs.fatigue =
      teacher.needs.cold = teacher.needs.company = 0;
    teacher.mood.security = 100;
    sim.step();
    if (teacher.action === 'teach' && teacher.targetPersonId === child.id) {
      teachTicks++;
      if (teacher.order !== null) teachOrdered = true;
    }
  }
  return {teacher, child, teachTicks, teachOrdered};
}

describe('M16 T1 teaching a child a supplied technique', () => {
  it('an elder parent autonomously teaches their child a prerequisite-free technique', () => {
    const r = trial('parent-teaches');
    expect(r.teachTicks).toBeGreaterThan(0);
    expect(r.teachOrdered).toBe(false);
    expect(r.child.knownTech.has('cordage')).toBe(true);
  });

  it('a teacher with nothing to teach offers no lesson', () => {
    const r = trial('teacher-knows-nothing');
    expect(r.teachTicks).toBe(0);
    expect(r.child.knownTech.has('cordage')).toBe(false);
  });

  it('a child who already knows the only technique is not taught it', () => {
    const r = trial('child-already-knows');
    expect(r.teachTicks).toBe(0);
    expect(r.child.knownTech.has('cordage')).toBe(true);
  });

  it('a technique whose prerequisite the child lacks cannot be taught', () => {
    const r = trial('missing-prerequisite');
    expect(r.teachTicks).toBe(0);
    expect(r.child.knownTech.has('hafting')).toBe(false);
  });
});
