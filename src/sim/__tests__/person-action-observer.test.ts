import { describe, expect, it } from 'vitest';
import { PersonActionObserver } from '../../../tools/person-action-observer.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { JOB_IDS, type JobId } from '../entities/Job.ts';

function fixture() {
  const zero = (): Record<JobId, number> =>
    Object.fromEntries(JOB_IDS.map(id => [id, 0])) as Record<JobId, number>;
  const jobs = { holderTicks: zero(), holderMatchTicks: zero(),
    otherTicks: zero(), otherMatchTicks: zero() };
  const sleep = { sleepStarts: 0, sleepFatigueFalls: 0 };
  const stall = { stalledPeople: 0 };
  const actions: Record<string, number> = {};
  const observer = new PersonActionObserver(actions, jobs, sleep, stall);
  const a = new Person('A', 4, 4, 0, new RNG('watch-a'));
  const b = new Person('B', 5, 5, 0, new RNG('watch-b'));
  return { observer, jobs, sleep, stall, actions, a, b };
}

describe('independent person action observers (#138)', () => {
  it('records sleep starts and recovery before anybody has a job, without job samples', () => {
    const { observer, jobs, sleep, actions, a } = fixture();
    a.action = 'sleep'; a.needs.fatigue = 60;
    observer.observe([a], 3);
    a.needs.fatigue = 50;
    observer.observe([a], 3);
    a.needs.fatigue = 55; // no decrease from the last recorded low
    observer.observe([a], 3);
    a.action = 'idle';
    observer.observe([a], 3);
    a.action = 'sleep'; a.needs.fatigue = 40;
    observer.observe([a], 3);
    expect(sleep).toEqual({ sleepStarts: 2, sleepFatigueFalls: 1 });
    expect(actions).toEqual({ sleep: 4, idle: 1 });
    for (const counts of Object.values(jobs)) expect(Object.values(counts).every(n => n === 0)).toBe(true);
  });

  it('detects an ordered stall before any occupation exists, exactly at the day boundary', () => {
    const { observer, stall, jobs, a } = fixture();
    a.order = 'build'; a.action = 'build';
    observer.observe([a], 3); // establishes initial position/action
    observer.observe([a], 3);
    observer.observe([a], 3);
    expect(stall.stalledPeople).toBe(0);
    observer.observe([a], 3);
    expect(stall.stalledPeople).toBe(1);
    expect(Object.values(jobs.holderTicks).every(n => n === 0)).toBe(true);
  });

  it('does not count movement, work progress, timed work or cancelled orders as stalls', () => {
    const { observer, stall, a } = fixture();
    a.order = 'build'; a.action = 'build';
    for (let i = 0; i < 6; i++) { a.workedTicks++; observer.observe([a], 3); }
    for (let i = 0; i < 6; i++) { a.x++; observer.observe([a], 3); }
    a.actionTimer = 4;
    for (let i = 0; i < 6; i++) observer.observe([a], 3);
    a.actionTimer = 0; a.order = null;
    for (let i = 0; i < 6; i++) observer.observe([a], 3);
    expect(stall.stalledPeople).toBe(0);
    a.order = 'build';
    for (let i = 0; i < 4; i++) observer.observe([a], 3);
    expect(stall.stalledPeople).toBe(1);
  });

  it('starts job sampling for everyone on the first job tick, and keeps the existing latch', () => {
    const { observer, jobs, sleep, a, b } = fixture();
    a.action = 'forage'; b.action = 'sleep'; b.needs.fatigue = 60;
    observer.observe([b, a], 3);
    expect(jobs.holderTicks.forager).toBe(0);
    expect(jobs.otherTicks.forager).toBe(0);
    a.job = 'forager'; b.needs.fatigue = 50;
    observer.observe([b, a], 3); // holder is deliberately last
    expect(jobs.holderTicks.forager).toBe(1);
    expect(jobs.holderMatchTicks.forager).toBe(1);
    expect(jobs.otherTicks.forager).toBe(1);
    expect(jobs.otherMatchTicks.forager).toBe(0);
    expect(jobs.otherTicks.hunter).toBe(2);
    a.job = null; b.needs.fatigue = 40;
    observer.observe([b, a], 3);
    expect(jobs.holderTicks.forager).toBe(1);
    expect(jobs.otherTicks.forager).toBe(3);
    expect(jobs.otherMatchTicks.forager).toBe(1);
    expect(sleep).toEqual({ sleepStarts: 1, sleepFatigueFalls: 2 });
  });

  it('retains the stall and sleep observers when an occupation already exists', () => {
    const { observer, jobs, stall, sleep, a, b } = fixture();
    a.job = 'builder'; a.order = 'build'; a.action = 'build';
    b.action = 'sleep'; b.needs.fatigue = 60;
    for (let i = 0; i < 4; i++) {
      observer.observe([a, b], 3);
      b.needs.fatigue -= 5;
    }
    expect(jobs.holderTicks.builder).toBe(4);
    expect(jobs.holderMatchTicks.builder).toBe(4);
    expect(stall.stalledPeople).toBe(1);
    expect(sleep).toEqual({ sleepStarts: 1, sleepFatigueFalls: 3 });
  });
});
