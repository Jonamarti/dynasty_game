import { describe, expect, it } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { makeConfig } from '../core/Config.ts';
import { ITEMS } from '../entities/Item.ts';
import { TRIES_TO_TEST, type Idea } from '../knowledge/Synthesis.ts';
import { settleIntoPractice, abandonStaleIdeas, tryConceive, testPrototypes } from '../knowledge/ResearchLifecycle.ts';

function idea(tech: Idea['tech'], stage: Idea['stage'] = 'researching'): Idea {
  return { tech, stage, insight: 1, story: 'fixture', conceivedTick: 0,
    effort: 0, discussedWith: [], trials: 0, proof: 0, failedTests: 0, tries: 0 };
}
function fixture(seed = 12) {
  const person = new Person('Researcher', 4, 4, 0, new RNG('research-boundary'));
  person.age = 30 * person.daysPerYear;
  const config = makeConfig({ seed: 'research-boundary' });
  const insights: string[] = [];
  const ctx = { rng: new RNG(seed), tick: 100 * config.time.ticksPerDay,
    ticksPerDay: config.time.ticksPerDay, knowledge: config.knowledge,
    onInsight: (_person: Person, text: string) => { insights.push(text); } };
  return { person, ctx, insights };
}

describe('research lifecycle boundary', () => {
  it('settles a tried practice before abandoning an unbuilt stale device', () => {
    const { person, ctx, insights } = fixture();
    const practice = idea('plant_lore');
    practice.tries = TRIES_TO_TEST;
    const unbuilt = idea('cordage');
    person.ideas = [practice, unbuilt];
    const before = ctx.rng.snapshot();
    settleIntoPractice(person, ctx);
    abandonStaleIdeas(person, ctx);
    expect(person.ideas).toEqual([practice]);
    expect(practice.stage).toBe('prototyped');
    expect(person.knownTech.has('plant_lore')).toBe(false);
    expect(insights).toHaveLength(2);
    expect(ctx.rng.snapshot()).toEqual(before);
  });

  it('does not even gather conception routes or draw randomness with both slots occupied', () => {
    const { person, ctx } = fixture();
    person.ideas = [idea('cordage'), idea('plant_lore')];
    const before = ctx.rng.snapshot();
    let routeReads = 0;
    tryConceive(person, ctx, () => { routeReads++; return []; });
    expect(routeReads).toBe(0);
    expect(person.ideas).toHaveLength(2);
    expect(ctx.rng.snapshot()).toEqual(before);
  });

  it('proves a cooking prototype with its original two RNG draws and records food evidence', () => {
    const { person, ctx, insights } = fixture();
    const design = idea('cooking', 'prototyped');
    person.knownTech.add('firemaking');
    person.ideas = [design];
    ctx.knowledge = { ...ctx.knowledge, trialChance: 1, trialsToProve: 1 };
    const expected = RNG.fromSnapshot(ctx.rng.snapshot());
    expected.next(); expected.next();
    testPrototypes(person, ctx);
    expect(ctx.rng.snapshot()).toEqual(expected.snapshot());
    expect(design).toMatchObject({ stage: 'proven', trials: 1, proof: 1, insight: 0 });
    expect(person.knownTech.has('cooking')).toBe(true);
    expect(person.techLevel.get('cooking')).toBe(0);
    expect(person.beliefs.get('eat:roast_meat')).toMatchObject({
      value: ITEMS.meat!.nutrition + 10, source: 'own', tick: ctx.tick,
    });
    expect(person.beliefs.get('eat:roast_fish')).toMatchObject({
      value: ITEMS.fish!.nutrition + 8, source: 'own', tick: ctx.tick,
    });
    expect(insights).toHaveLength(1);
  });
});
