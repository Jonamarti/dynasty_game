import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Simulation, type Band } from '../core/Simulation.ts';
import { moduleEnabled, normalizeDisabledModules, type ModuleId } from '../core/SimulationModules.ts';
import { telemetry } from '../core/Telemetry.ts';
import { ADULT_YEARS, type Person } from '../entities/Person.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { conspiracyAgainst } from '../social/Factions.ts';
import { COUP_QUORUM, fightOf, governs, heirOf, loyalistsOf, reignsForLife } from '../social/Polity.ts';
import { considerDiplomaticStance } from '../systems/BandDiplomacy.ts';
import { bandStandingScore, selectBandChief } from '../systems/BandLeadership.ts';
import { considerPoliticalCoup } from '../systems/BandPoliticalLeadership.ts';
import type { BandContext } from '../systems/BandSystem.ts';
import { WorldState } from '../world/WorldState.ts';

const TWO = {
  seed: 'polity-test',
  world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4, predators: 0 },
  population: { bands: 2, peoplePerBand: 8, startingTech: ['pottery', 'division_of_labour', 'chiefdom'] },
};
const OFF: ModuleId[] = ['royalLeadership'];
const record = (sim: Simulation) => toCheckpointRecord(sim);

function fixture(off: boolean) {
  const sim = new Simulation({ ...TWO, ...(off ? { disabledModules: OFF } : {}) });
  let dailyCtx: BandContext | undefined;
  const daily = sim.bandSystem.daily.bind(sim.bandSystem);
  const spy = vi.spyOn(sim.bandSystem, 'daily').mockImplementation((bands, people, ctx) => {
    dailyCtx = ctx;
    daily(bands, people, ctx);
  });
  try {
    for (let i = 0; i <= sim.config.time.ticksPerDay; i++) sim.step();
  } finally { spy.mockRestore(); }
  if (!dailyCtx) throw Error('missing real daily context');
  const ctx = dailyCtx as BandContext;
  const [ours, theirs] = sim.bands.filter(b => !b.outcast);
  if (!ours || !theirs) throw Error('two-band fixture required');
  const members = (b: Band) => sim.livingPeople().filter(p => p.bandId === b.id);
  for (const p of sim.livingPeople()) {
    p.age = Math.max(p.age, ADULT_YEARS * p.daysPerYear);
    p.job = 'forager';
    p.knownTech.delete('kingship');
    p.knownTech.delete('law_code');
  }
  const elect = (b: Band) => {
    const p = members(b).find(p => !p.isPlayer && !p.isChild);
    if (!p) throw Error('NPC chief required');
    b.chiefId = p.id;
    b.chiefSince = ctx.day;
    sim.bandSystem.chiefByBand.set(b.id, p.id);
    return p;
  };
  const king = elect(ours), otherChief = elect(theirs);
  king.knownTech.add('kingship');
  const candidates = members(ours).filter(p => p.id !== king.id && !p.isPlayer);
  const [heir, challenger] = candidates;
  if (!heir || !challenger) throw Error('two eligible non-royal candidates required');
  const election = () => {
    const roster = members(ours);
    selectBandChief(ours, roster, ctx, sim.bandSystem.chiefByBand,
      p => bandStandingScore(p, ours, roster, ctx));
  };
  return { sim, ctx, ours, theirs, king, otherChief, candidates, heir, challenger, members, election };
}

describe('royal leadership module (detailed laboratory)', () => {
  let wasEnabled = false;
  beforeEach(() => { wasEnabled = telemetry.isEnabled(); telemetry.enable(); });
  afterEach(() => { if (!wasEnabled) telemetry.disable(); });

  it('lets a knowledgeable monarch reign for life only when enabled; the ordinary election still runs', () => {
    for (const off of [false, true]) {
      const { sim, ctx, ours, king, challenger, election } = fixture(off);
      expect(king.knownTech.has('kingship')).toBe(true);
      expect(reignsForLife(king, sim.config.disabledModules)).toBe(!off);
      ours.chiefSince = ctx.day - 200;
      challenger.skills.persuade = 100_000;
      const days = telemetry.get('king_days');
      const reigns = telemetry.get('king_reigns_days');
      const before = telemetry.get('chief_chosen');
      election();
      expect(ours.chiefId).toBe(off ? challenger.id : king.id);
      expect(sim.bandSystem.chiefByBand.get(ours.id)).toBe(ours.chiefId);
      expect(telemetry.get('king_days') - days).toBe(off ? 0 : 1);
      expect(telemetry.get('king_reigns_days') - reigns).toBe(off ? 0 : 1);
      expect(telemetry.get('chief_chosen') - before).toBe(off ? 1 : 0);
      if (off) {
        expect(ours.chiefSince).toBe(ctx.day);
        expect(sim.standing(challenger, king, 'goto').isChief).toBe(true);
      }
    }
  });

  it('chooses a real eligible heir only with a crown; otherwise elects a better regarded adult', () => {
    for (const off of [false, true]) {
      const { sim, ours, king, heir, challenger, members, election } = fixture(off);
      king.householdId = null;
      king.childIds = [heir.id];
      challenger.skills.persuade = 100_000;
      expect(heirOf(king, members(ours), sim.householdsById)?.id).toBe(heir.id);
      king.die('test');
      const before = telemetry.get('crown_inherited');
      election();
      expect(ours.chiefId).toBe(off ? challenger.id : heir.id);
      expect(telemetry.get('crown_inherited') - before).toBe(off ? 0 : 1);
      expect(heir.chronicle.some(line => line.text.includes('inherited the rule'))).toBe(!off);
    }
  });

  it('suppresses an eligible royal coup before its cooldown, chronicle or leadership mutation', () => {
    for (const off of [false, true]) {
      const { sim, ours, king, candidates, ctx, members } = fixture(off);
      const plotters = candidates.slice(0, 3);
      expect(plotters).toHaveLength(3);
      king.householdId = null;
      king.skills.fight = 0;
      for (const p of members(ours)) { p.traits.loyalty = 1; p.traits.malice = 0; }
      for (const p of plotters) {
        p.skills.fight = 100;
        for (let i = 0; i < 12 && sim.relationships.opinion(p.id, king.id) > -40; i++) {
          sim.relationships.addDeed(p.id, king.id, -25, sim.time.tick);
        }
        for (const q of plotters) if (q !== p) {
          for (let i = 0; i < 6; i++) sim.relationships.addDeed(p.id, q.id, 20, sim.time.tick);
        }
      }
      plotters[0]!.traits.loyalty = 0.1;
      const roster = members(ours);
      const faction = conspiracyAgainst(king.id, roster, sim.relationships);
      expect(faction?.memberIds.length).toBeGreaterThanOrEqual(COUP_QUORUM);
      const participants = roster.filter(p => faction!.memberIds.includes(p.id));
      expect(fightOf(participants)).toBeGreaterThan(fightOf([king, ...loyalistsOf(king, roster, new Set(faction!.memberIds))]));
      const { coupConsidered } = sim.bandSystem as unknown as { coupConsidered: Map<number, number> };
      coupConsidered.delete(ours.id);
      const before = telemetry.get('coup_attempted');
      const won = telemetry.get('coup_won');
      considerPoliticalCoup(ours, roster, ctx, sim.bandSystem.chiefByBand, coupConsidered);
      expect(ours.chiefId).toBe(off ? king.id : faction!.instigatorId);
      expect(coupConsidered.get(ours.id)).toBe(off ? undefined : ctx.day);
      expect(telemetry.get('coup_attempted') - before).toBe(off ? 0 : 1);
      expect(telemetry.get('coup_won') - won).toBe(off ? 0 : 1);
      expect(king.chronicle.some(line => line.text.includes('overthrown'))).toBe(!off);
    }
  });

  it('gates crown-derived public diplomacy, while law-based government can still declare and submit', () => {
    for (const off of [false, true]) {
      const { sim, ours, theirs, king, otherChief } = fixture(off);
      expect(governs(king, sim.config.disabledModules)).toBe(!off);
      expect(sim.declare(king, theirs.id, 'war')).toBe(!off);
      expect(sim.bandRelations.stance(ours.id, theirs.id)).toBe(off ? null : 'war');
      sim.bandRelations.setStance(ours.id, theirs.id, 'war', sim.time.day);
      expect(sim.submit(otherChief, ours.id)).toBe(!off);
      expect(sim.bandRelations.stance(ours.id, theirs.id)).toBe(off ? 'war' : 'tributary');
      king.knownTech.add('law_code');
      expect(governs(king, sim.config.disabledModules)).toBe(true);
      sim.bandRelations.clearStance(ours.id, theirs.id);
      expect(sim.declare(king, theirs.id, 'war')).toBe(true);
      expect(sim.submit(otherChief, ours.id)).toBe(true);
    }
  });

  it('uses the same government predicate in real automatic diplomatic stance decisions', () => {
    for (const off of [false, true]) {
      const { sim, ctx, ours, theirs, king, members } = fixture(off);
      king.traits.aggression = 1;
      sim.bandRelations.clearStance(ours.id, theirs.id);
      sim.bandRelations.add(ours.id, theirs.id, -100);
      const before = telemetry.get('war_declared');
      // No tribute state here. The stance policy uses the captured real
      // Simulation.declare callback rather than a stubbed success.
      considerDiplomaticStance(ours, members(ours), sim.bands, ctx, sim.bandSystem.chiefByBand, () => {});
      expect(sim.bandRelations.stance(ours.id, theirs.id)).toBe(off ? null : 'war');
      expect(telemetry.get('war_declared') - before).toBe(off ? 0 : 1);
    }
  });

  it('removes only crown-based overlord authority, retaining own-band leadership', () => {
    for (const off of [false, true]) {
      const { sim, ours, theirs, king, otherChief, challenger } = fixture(off);
      sim.bandRelations.setStance(ours.id, theirs.id, 'tributary', sim.time.day, ours.id);
      expect(sim.standing(king, otherChief, 'goto').because.includes('king over their people')).toBe(!off);
      expect(sim.standing(king, challenger, 'goto').isChief).toBe(true);
    }
  });

  it('keeps physical captivity but not crown-derived ownership, while law-derived ownership remains', () => {
    for (const off of [false, true]) {
      const { sim, ours, theirs, king, members } = fixture(off);
      const binder = members(ours).find(p => p.householdId !== null)!;
      const [victim, second] = members(theirs);
      if (!binder || !victim || !second) throw Error('capture opportunity required');
      const take = (p: Person) => (sim as unknown as { takeCaptive: (person: Person, binder: Person) => void }).takeCaptive(p, binder);
      take(victim);
      expect(victim.captiveOf).toBe(ours.id);
      expect(victim.serfOf).toBe(off ? null : binder.householdId);
      king.knownTech.add('law_code');
      take(second);
      expect(second.captiveOf).toBe(ours.id);
      expect(second.serfOf).toBe(binder.householdId);
    }
  });

  it('does not count a disabled crown as civilisation, even with its knowledge present', () => {
    for (const off of [false, true]) {
      const { sim, ours, king } = fixture(off);
      for (const tech of ['farming', 'writing', 'division_of_labour', 'taxation', 'standing_army'] as const) {
        king.knownTech.add(tech);
      }
      expect(sim.civilisationLacks(ours.id)).toEqual(off ? ['kingship'] : []);
      expect(sim.isCivilisation(ours.id)).toBe(!off);
      expect(king.knownTech.has('kingship')).toBe(true);
    }
  });

  it('canonicalizes and round-trips the startup profile with other switches, rejecting the world root', () => {
    const disabled = ['localBarter', 'politicalDues', 'royalLeadership'];
    expect(normalizeDisabledModules([...disabled].reverse())).toEqual(disabled);
    expect(moduleEnabled('royalLeadership', OFF)).toBe(false);
    const a = new Simulation({ ...TWO, disabledModules: disabled as ModuleId[] });
    for (let i = 0; i < 80; i++) a.step();
    const checkpoint = JSON.parse(JSON.stringify(record(a)));
    expect(checkpoint.config.disabledModules).toEqual(disabled);
    const b = Simulation.fromCheckpointRecord(checkpoint);
    expect(record(b)).toEqual(record(a));
    for (let i = 0; i < 80; i++) { a.step(); b.step(); }
    expect(record(b)).toEqual(record(a));
    expect(() => new WorldState({ ...TWO, disabledModules: OFF })).toThrow(/standalone detailed laboratory/);
  });
});
