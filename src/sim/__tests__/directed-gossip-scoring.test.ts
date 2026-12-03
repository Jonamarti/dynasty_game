import { describe, expect, it } from 'vitest';
import { scoreDirectedGossip } from '../ai/DirectedGossipScoring.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { SpatialHash } from '../core/SpatialHash.ts';

function fixture() {
  const teller = new Person('Teller', 4, 4, 0, new RNG('gossip-score-teller'));
  const listener = new Person('Listener', 5, 4, 0, new RNG('gossip-score-listener'));
  const subject = new Person('Subject', 40, 40, 0, new RNG('gossip-score-subject'));
  const observer = new Person('Observer', 6, 4, 0, new RNG('gossip-score-observer'));
  const peopleHash = new SpatialHash<Person>(8);
  peopleHash.rebuild([teller, listener, subject]);
  const ctx = { peopleHash, sightRadius: 12 };
  const rows: { id: string; score: number }[] = [];
  const status = 10;
  const pull = 0.0001;
  const score = () => {
    rows.length = 0;
    return scoreDirectedGossip(teller, listener, ctx, status, pull, {
      add: (id, value) => { rows.push({ id, score: value }); },
      proximityBonus: () => 1,
    });
  };
  const record = (id: number, type: 'theft' | 'gift', actor = subject, observerPerson = teller) => {
    observerPerson.memory.record({ id, type, actorId: actor.id, targetId: teller.id,
      x: 4, y: 4, tick: 40, magnitude: 1, witnesses: 1, victimBandId: teller.bandId }, true, 1);
  };
  return { teller, listener, subject, observer, peopleHash, rows, status, pull, score, record };
}

describe('directed gossip scoring boundary', () => {
  it('offers bad and good news independently using the existing scores and privacy', () => {
    const { teller, listener, subject, observer, peopleHash, rows, status, pull, score, record } = fixture();
    record(101, 'theft');
    record(102, 'gift');
    const { bad, good } = teller.memory.bestSignedStory();
    expect(bad).not.toBeNull();
    expect(good).not.toBeNull();
    expect(score()).toEqual({ slanderSubjectId: subject.id, praiseSubjectId: subject.id });
    const slander = bad!.salience * (0.4 + teller.traits.malice * 1.4);
    const praise = good!.salience * (0.25 + teller.traits.loyalty * 0.5 + status * pull);
    expect(rows).toEqual([{ id: 'slander', score: slander }, { id: 'praise', score: praise }]);
    peopleHash.rebuild([teller, listener, subject, observer]);
    score();
    expect(rows).toEqual([{ id: 'slander', score: slander * (1 / (1 + 0.45)) }, { id: 'praise', score: praise }]);
  });

  it('does not tell the listener their own deed or repeat a story the listener knows', () => {
    const { teller, listener, subject, rows, score, record } = fixture();
    record(101, 'theft', listener);
    record(102, 'gift', subject);
    record(102, 'gift', subject, listener);
    expect(score()).toEqual({ slanderSubjectId: null, praiseSubjectId: null });
    expect(rows).toEqual([]);
    expect(teller.memory.bestSignedStory().bad?.actorId).toBe(listener.id);
  });
});
