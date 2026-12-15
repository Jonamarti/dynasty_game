/** #182/#200 T1: tending is a supplied-opportunity capability, not a
 * population-share check. A healer who knows herbalism beside a same-band
 * patient with an infected, fevered wound must choose `tend` on their own,
 * dress the wound (an herb is spent exactly when it does the curing), and
 * raise the patient's health — while natural recovery is configured to zero,
 * so any rise is the healer's work. Controls: no herbalism, no herb, and a
 * healthy patient. The #201 lab observer measured these opportunities in
 * whole worlds (candidate herb-holder ticks collapsed to 0); this fixture
 * pins the mechanism itself. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {techPower} from '../knowledge/Tech.ts';
import type {Person} from '../entities/Person.ts';

type Variant = 'infected-herb' | 'infected-no-herb' | 'no-herbalism' | 'healthy';

function trial(variant: Variant) {
  const sim = new Simulation({
    seed: 'm16-tend-t1',
    world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
      wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
      fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
    population: {bands: 1, peoplePerBand: 2, conceptionChance: 0,
      startingTech: variant === 'no-herbalism' ? [] : ['herbalism']},
    needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
      coldRate: 0, companyRate: 0, spoilRate: 0, recoveryRate: 0},
    motivation: {nightSleep: false},
  });
  const members = sim.livingPeople();
  assert.equal(members.length, 2);
  const [healer, patient] = members as [Person, Person];

  // A real adjacent pair of dry, connected tiles near the founders' ground.
  const origins = members.map(p => ({x: p.x, y: p.y}));
  let home: {x: number; y: number} | null = null;
  let beside: {x: number; y: number} | null = null;
  outer: for (const origin of origins) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = Math.floor(origin.x) + dx, y = Math.floor(origin.y) + dy;
      if (!sim.world.inBounds(x, y) || !sim.world.isWalkable(x, y) ||
          sim.world.isWater(x, y)) continue;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (sim.world.inBounds(nx, ny) && sim.world.isWalkable(nx, ny) &&
            !sim.world.isWater(nx, ny) && sim.world.sameRegion(x, y, nx, ny)) {
          home = {x, y};
          beside = {x: nx, y: ny};
          break outer;
        }
      }
    }
  }
  assert(home && beside, 'a connected dry pair for healer and patient');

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
    p.health = 100;
    p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = p.needs.company = 0;
    assert(p.alive && !p.isChild && !p.isPlayer && p.order === null);
  }
  healer.x = home!.x;
  healer.y = home!.y;
  patient.x = beside!.x;
  patient.y = beside!.y;
  healer.skills.heal = 80;
  if (variant === 'no-herbalism') healer.knownTech.delete('herbalism');
  assert.equal(techPower(healer, 'herbalism') > 0, variant !== 'no-herbalism');
  if (variant !== 'infected-no-herb') healer.inventory.add('herbs', 2);

  patient.health = variant === 'healthy' ? 100 : 50;
  if (variant.startsWith('infected') || variant === 'no-herbalism') {
    patient.body.torso = {damage: 0.5, wound: 'infected', peak: 0.5};
    patient.conditions = [{kind: 'fever', severity: 'moderate', days: 0, part: 'torso'}];
  }
  sim.peopleHash.rebuild(sim.people);

  const healthBefore = patient.health;
  const herbsBefore = healer.inventory.count('herbs');
  const feverOf = () => patient.conditions.find(c => c.kind === 'fever' && c.part === 'torso');
  const woundOf = () => patient.body.torso.wound;

  let tendTicks = 0;
  let tendOrdered = false;
  let atFirstDressing: {wound: string; severity: string | null; herbs: number} | null = null;
  for (let i = 0; i < 150; i++) {
    // Keep the supplied opportunity supplied: the patient may wander off
    // between thinks, and the fixture's question is about the healer.
    if (Math.hypot(patient.x - healer.x, patient.y - healer.y) > 2) {
      patient.x = beside!.x;
      patient.y = beside!.y;
    }
    sim.step();
    if (healer.action === 'tend' && healer.targetPersonId === patient.id) {
      tendTicks++;
      if (healer.order !== null) tendOrdered = true;
      if (atFirstDressing === null && healer.workedTicks >= 2) {
        atFirstDressing = {
          wound: woundOf(),
          severity: feverOf()?.severity ?? null,
          herbs: healer.inventory.count('herbs'),
        };
      }
    }
  }
  return {healer, patient, healthBefore, herbsBefore, tendTicks, tendOrdered,
    atFirstDressing, feverOf, woundOf};
}

describe('M16 T1 tending a supplied patient', () => {
  it('an herb-aware healer dresses an infected wound, spends one herb and raises health', () => {
    const r = trial('infected-herb');
    expect(r.tendTicks).toBeGreaterThan(0);
    expect(r.tendOrdered).toBe(false);
    expect(r.atFirstDressing).toEqual({wound: 'tended', severity: null, herbs: r.herbsBefore - 1});
    expect(r.woundOf()).toBe('tended');
    expect(r.feverOf()).toBeUndefined();
    expect(r.patient.health).toBeGreaterThan(r.healthBefore + 5);
    expect(r.healer.inventory.count('herbs')).toBe(r.herbsBefore - 1);
  });

  it('without an herb the same healer eases the fever a grade and still tends', () => {
    const r = trial('infected-no-herb');
    expect(r.tendTicks).toBeGreaterThan(0);
    expect(r.atFirstDressing).toEqual({wound: 'infected', severity: 'mild', herbs: 0});
    expect(r.patient.health).toBeGreaterThan(r.healthBefore + 5);
  });

  it('a healer who does not know herbalism never tends, however hurt the patient', () => {
    const r = trial('no-herbalism');
    expect(r.tendTicks).toBe(0);
    expect(r.woundOf()).toBe('infected');
    expect(r.feverOf()?.severity).toBe('moderate');
    expect(r.patient.health).toBeLessThanOrEqual(r.healthBefore);
    expect(r.healer.inventory.count('herbs')).toBe(r.herbsBefore);
  });

  it('a healthy patient is not tended', () => {
    const r = trial('healthy');
    expect(r.tendTicks).toBe(0);
    expect(r.patient.health).toBe(100);
    expect(r.healer.inventory.count('herbs')).toBe(r.herbsBefore);
  });
});
