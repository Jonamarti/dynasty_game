import { describe, expect, it, vi } from 'vitest';
import { conversationNewsWeight, NEWS_PULL, NEWS_URGE } from '../ai/ConversationNewsScoring.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';

function fixture() {
  const teller = new Person('Teller', 4, 4, 0, new RNG('news-teller'));
  const informed = new Person('Informed', 5, 4, 0, new RNG('news-informed'));
  const stranger = new Person('Stranger', 6, 4, 0, new RNG('news-stranger'));
  const actor = new Person('Actor', 7, 4, 0, new RNG('news-actor'));
  const record = (observer: Person, id: number, type: 'gift' | 'theft') => {
    observer.memory.record({ id, type, actorId: actor.id, targetId: teller.id,
      x: 4, y: 4, tick: 40, magnitude: 1, witnesses: 1, victimBandId: teller.bandId }, true, 1);
  };
  return { teller, informed, stranger, record };
}

describe('ordinary conversation news incentive boundary', () => {
  it('scans the teller once, then checks the strongest event against each listener', () => {
    const { teller, informed, stranger, record } = fixture();
    record(teller, 101, 'gift');
    record(teller, 102, 'theft');
    record(informed, 102, 'theft');
    const best = teller.memory.bestStory()!;
    expect(best.eventId).toBe(102);
    const scan = vi.spyOn(teller.memory, 'bestStory');
    const untold = conversationNewsWeight(teller);
    expect(untold(informed)).toBe(0);
    expect(untold(stranger)).toBe(best.salience);
    expect(untold(stranger)).toBe(best.salience);
    expect(scan).toHaveBeenCalledTimes(1);
    expect(untold(stranger) * NEWS_PULL).toBe(best.salience * 5);
    expect(untold(stranger) * NEWS_URGE).toBe(best.salience * 0.1);
  });

  it('gives no news incentive when memory is empty and preserves the snapshot salience without a new floor', () => {
    const { teller, stranger, record } = fixture();
    expect(conversationNewsWeight(teller)(stranger)).toBe(0);
    record(teller, 101, 'gift');
    const entry = teller.memory.bestStory()!;
    entry.salience = 0.1;
    const untold = conversationNewsWeight(teller);
    entry.salience = 0.05;
    expect(untold(stranger)).toBe(0.1);
    expect(conversationNewsWeight(teller)(stranger)).toBe(0.05);
    record(stranger, 101, 'gift');
    expect(untold(stranger)).toBe(0);
  });
});
