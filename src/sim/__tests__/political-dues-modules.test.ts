import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Simulation, type Band } from '../core/Simulation.ts';
import { actionEnabled, moduleEnabled, normalizeDisabledModules, type ModuleId } from '../core/SimulationModules.ts';
import { telemetry } from '../core/Telemetry.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { Household } from '../entities/Household.ts';
import { ADULT_YEARS, type Person } from '../entities/Person.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { WAR_MIN_DAYS, governs, strengthOf, submits } from '../social/Polity.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import type { BandContext } from '../systems/BandSystem.ts';
import { WorldState } from '../world/WorldState.ts';

const TWO = {
  seed: 'polity-test',
  world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4, predators: 0 },
  population: { bands: 2, peoplePerBand: 6, startingTech: ['pottery', 'division_of_labour', 'chiefdom'] },
};
const OFF: ModuleId[] = ['politicalDues'];
const record = (sim: Simulation) => toCheckpointRecord(sim);

/** Real simulation contexts, not substitutes for the action/command executor. */
function fixture(off: boolean) {
  const sim = new Simulation({ ...TWO, ...(off ? { disabledModules: OFF } : {}) });
  const { actionSystem } = sim as unknown as { actionSystem: ActionSystem };
  let actionCtx: ActionContext | undefined;
  let dailyCtx: BandContext | undefined;
  const execute = actionSystem.execute.bind(actionSystem);
  const daily = sim.bandSystem.daily.bind(sim.bandSystem);
  const actionSpy = vi.spyOn(actionSystem, 'execute').mockImplementation((p, ctx) => {
    actionCtx = ctx;
    return execute(p, ctx);
  });
  const dailySpy = vi.spyOn(sim.bandSystem, 'daily').mockImplementation((bands, people, ctx) => {
    dailyCtx = ctx;
    daily(bands, people, ctx);
  });
  try {
    // Choose a non-planning day so a new construction site cannot take the
    // controlled tax bearer away before the fiscal pass.
    for (let i = 0; i < sim.config.time.ticksPerDay * 3 + 2; i++) {
      sim.step();
      if (dailyCtx && (dailyCtx as BandContext).day % 3 !== 0 && actionCtx) break;
    }
  } finally { actionSpy.mockRestore(); dailySpy.mockRestore(); }
  if (!dailyCtx || !actionCtx || (dailyCtx as BandContext).day % 3 === 0) throw Error('missing real policy contexts');

  const [ours, theirs] = sim.bands.filter(b => !b.outcast);
  if (!ours || !theirs) throw Error('two-band fixture required');
  for (const p of sim.livingPeople()) {
    p.age = Math.max(p.age, ADULT_YEARS * p.daysPerYear);
    p.forgetPlans(); p.clearTarget(); p.clearOrder();
    p.action = 'idle'; p.actionTimer = 0;
    p.needs.hunger = p.needs.thirst = p.needs.cold = p.needs.fatigue = p.needs.company = 0;
    p.job = 'forager';
    for (const [id, quantity] of p.inventory.entries()) p.inventory.remove(id, quantity);
  }
  // Existing sites remain physical but this fixture supplies no work order
  // sponsor or backers. It tests a real tax opportunity, not competition with
  // unfinished construction.
  for (const b of sim.buildings) {
    if (!b.complete) { b.sponsorId = null; b.backers.length = 0; }
  }
  const members = (b: Band) => sim.livingPeople().filter(p => p.bandId === b.id);
  const elect = (b: Band) => {
    const p = members(b).find(p => !p.isPlayer && !p.isChild);
    if (!p) throw Error('NPC chief required');
    b.chiefId = p.id;
    b.chiefSince = sim.time.day;
    sim.bandSystem.chiefByBand.set(b.id, p.id);
    return p;
  };
  const chief = elect(ours), rival = elect(theirs);
  const payer = members(ours).find(p => p.id !== chief.id && !p.isPlayer);
  if (!payer) throw Error('NPC bearer required');
  return { sim, ours, theirs, chief, rival, payer, members, actionSystem, actionCtx: actionCtx as ActionContext, dailyCtx: dailyCtx as BandContext };
}

function granary(sim: Simulation, owner: Person): Building {
  const b = new Building(BUILDINGS.granary!, Math.floor(owner.x), Math.floor(owner.y), owner.bandId, sim.ids);
  b.complete = true;
  sim.buildings.push(b);
  sim.buildingsById.set(b.id, b);
  sim.buildingHash.insert(b);
  sim.templeByBand.set(owner.bandId, b.id);
  return b;
}

function standIn(p: Person, b: Building): void {
  p.x = b.centerX; p.y = b.centerY;
}

function ownHouse(sim: Simulation, payer: Person): Household {
  if (payer.householdId !== null) {
    const old = sim.householdsById.get(payer.householdId);
    old?.remove(payer.id);
    if (old && old.headId === payer.id && old.memberIds.length) old.headId = old.memberIds[0]!;
  }
  const h = new Household('Payer', payer.id, payer.bandId, sim.time.tick, sim.ids);
  h.add(payer.id);
  payer.householdId = h.id;
  sim.households.push(h);
  sim.householdsById.set(h.id, h);
  return h;
}

describe('political dues module (detailed laboratory)', () => {
  let wasEnabled = false;
  beforeEach(() => { wasEnabled = telemetry.isEnabled(); telemetry.enable(); });
  afterEach(() => { if (!wasEnabled) telemetry.disable(); });

  it('owns only mandatory rendering and composes canonically with local barter', () => {
    expect(normalizeDisabledModules(['politicalDues', 'localBarter'])).toEqual(['localBarter', 'politicalDues']);
    expect(moduleEnabled('politicalDues', undefined)).toBe(true);
    expect(moduleEnabled('politicalDues', OFF)).toBe(false);
    expect(actionEnabled('render', OFF)).toBe(false);
    for (const id of ['eat','drink','take','store','give','feed','nurse','build','haul','gather','trade','patrol','attack']) {
      expect(actionEnabled(id, OFF), id).toBe(true);
    }
  });

  it('refuses real public levy/submission and render orders before mutation or command RNG', () => {
    for (const off of [false, true]) {
      const { sim, ours, theirs, chief, rival, payer } = fixture(off);
      chief.knownTech.add('taxation');
      chief.knownTech.add('law_code');
      expect(sim.declare(chief, theirs.id, 'war')).toBe(true);
      const oldRate = ours.taxRate;
      const before = record(sim).execution;
      const submitted = telemetry.get('tribute_submitted');
      expect(sim.setTaxRate(chief, 0.3)).toBe(!off);
      expect(ours.taxRate).toBe(off ? oldRate : 0.3);
      if (off) expect(sim.lastRefusal).toMatch(/disabled simulation module/);
      expect(sim.submit(rival, ours.id)).toBe(!off);
      expect(sim.bandRelations.stance(ours.id, theirs.id)).toBe(off ? 'war' : 'tributary');
      expect(telemetry.get('tribute_submitted') - submitted).toBe(off ? 0 : 1);
      expect(record(sim).execution).toEqual(before);
      if (off) {
        expect(sim.lastRefusal).toMatch(/disabled simulation module/);
        expect(sim.order(payer, 'render', { itemId: 'dried_meat', count: 2 })).toBe(false);
        expect(sim.command(chief, payer, 'render', { itemId: 'dried_meat', count: 2 })).toBe(false);
        expect(sim.lastRefusal).toMatch(/disabled simulation module/);
        expect(payer.action).toBe('idle');
        expect(record(sim).execution).toEqual(before);
      }
    }
  });

  it('gates the actual daily levy before rate, ledger, resentment, practice or dispatch', () => {
    for (const off of [false, true]) {
      const { sim, ours, chief, payer, dailyCtx } = fixture(off);
      chief.knownTech.add('taxation');
      chief.traits.greed = 1;
      const temple = granary(sim, chief);
      const house = ownHouse(sim, payer);
      for (const h of sim.households) if (h !== house) h.lastLevyDay = dailyCtx.day;
      payer.inventory.add('dried_meat', 10);
      const priorRate = ours.taxRate, priorDay = house.lastLevyDay;
      const priorPractice = chief.lately.get('levy') ?? 0;
      const ordered = telemetry.get('levy_ordered');
      const command = vi.spyOn(sim, 'command');
      let renderCommands = 0;
      try {
        sim.bandSystem.daily(sim.bands, sim.people, dailyCtx);
        renderCommands = command.mock.calls.filter(call => call[2] === 'render').length;
      } finally { command.mockRestore(); }
      expect(ours.taxRate).toBe(off ? priorRate : 0.3);
      expect(house.lastLevyDay).toBe(off ? priorDay : dailyCtx.day);
      expect(telemetry.get('levy_ordered') - ordered).toBe(off ? 0 : 1);
      expect(chief.lately.get('levy') ?? 0).toBe(priorPractice + (off ? 0 : 1));
      expect(renderCommands).toBe(off ? 0 : 1);
      expect(temple.store.count('dried_meat')).toBe(0);
    }
  });

  it('gates automatic submission at a real age/strength opportunity without ending war by fiat', () => {
    for (const off of [false, true]) {
      const { sim, ours, theirs, chief, rival, members, dailyCtx } = fixture(off);
      chief.knownTech.add('law_code');
      chief.traits.aggression = 1;
      rival.traits.aggression = 0.2;
      for (const p of members(ours)) p.job = 'soldier';
      expect(governs(chief)).toBe(true);
      expect(governs(rival)).toBe(false);
      expect(submits(rival, strengthOf(members(theirs)), strengthOf(members(ours)), WAR_MIN_DAYS)).toBe(true);
      sim.bandRelations.setStance(ours.id, theirs.id, 'war', dailyCtx.day - WAR_MIN_DAYS);
      sim.bandRelations.add(ours.id, theirs.id, -100);
      const before = telemetry.get('tribute_submitted');
      sim.bandSystem.daily(sim.bands, sim.people, dailyCtx);
      expect(sim.bandRelations.stance(ours.id, theirs.id)).toBe(off ? 'war' : 'tributary');
      expect(telemetry.get('tribute_submitted') - before).toBe(off ? 0 : 1);
    }
  });

  it('does not send automatic tribute or advance its cooldown when disabled, even with a supplied tributary record', () => {
    for (const off of [false, true]) {
      const { sim, ours, theirs, chief, rival, dailyCtx } = fixture(off);
      chief.knownTech.add('law_code');
      rival.traits.aggression = 0.2;
      const into = granary(sim, chief), source = granary(sim, rival);
      source.store.add('dried_meat', 60);
      // Deliberately inject a record at the data layer in both arms, rather
      // than letting the public submission gate make this test vacuous.
      sim.bandRelations.setStance(ours.id, theirs.id, 'tributary', dailyCtx.day, ours.id);
      const { tributePaid } = sim.bandSystem as unknown as { tributePaid: Map<number, number> };
      const last = tributePaid.get(theirs.id);
      const ordered = telemetry.get('tribute_ordered');
      sim.bandSystem.daily(sim.bands, sim.people, dailyCtx);
      expect(telemetry.get('tribute_ordered') - ordered).toBe(off ? 0 : 1);
      expect(tributePaid.get(theirs.id)).toBe(off ? last : dailyCtx.day);
      expect(source.store.count('dried_meat')).toBe(60);
      expect(into.store.count('dried_meat')).toBe(0);
    }
  });

  it('executes both tax and tribute delivery when enabled and retains ordinary physical storage when off', () => {
    for (const off of [false, true]) {
      const { sim, chief, rival, payer, actionSystem, actionCtx } = fixture(off);
      const temple = granary(sim, chief), foreign = granary(sim, rival);
      payer.inventory.add('dried_meat', 8);
      for (const tribute of [false, true]) {
        const destination = tribute ? foreign : temple;
        standIn(payer, destination);
        const initial = destination.store.count('dried_meat');
        const carried = payer.inventory.count('dried_meat');
        const event = tribute ? 'tribute_delivered' : 'tax_collected';
        const before = telemetry.get(event);
        expect(sim.order(payer, 'render', { itemId: 'dried_meat', count: 2 })).toBe(!off);
        if (!off) {
          if (tribute) payer.renderInto = foreign.id;
          actionSystem.execute(payer, actionCtx);
          actionSystem.execute(payer, actionCtx);
          expect(payer.action).toBe('idle');
        }
        expect(destination.store.count('dried_meat')).toBe(initial + (off ? 0 : 2));
        expect(payer.inventory.count('dried_meat')).toBe(carried - (off ? 0 : 2));
        expect(telemetry.get(event) - before).toBe(off ? 0 : 2);
      }
      standIn(payer, temple);
      const before = temple.store.count('dried_meat');
      const held = payer.inventory.count('dried_meat');
      expect(sim.order(payer, 'store', { buildingId: temple.id, itemId: 'dried_meat', count: 1 })).toBe(true);
      actionSystem.execute(payer, actionCtx);
      expect(temple.store.count('dried_meat')).toBe(before + 1);
      expect(payer.inventory.count('dried_meat')).toBe(held - 1);
      payer.needs.hunger = 50;
      expect(sim.eatItem(payer, 'dried_meat')).toBe(true);
      expect(payer.inventory.count('dried_meat')).toBe(held - 2);
      expect(payer.needs.hunger).toBeLessThan(50);
    }
  });

  it('stops either leg of an already committed disabled render, preserving goods and not practising it', () => {
    const { sim, chief, payer, actionSystem, actionCtx } = fixture(true);
    const temple = granary(sim, chief), home = granary(sim, payer);
    // Keep the destination distinct from the source even though both are
    // the same band's real storage buildings.
    sim.templeByBand.set(chief.bandId, temple.id);
    home.store.add('dried_meat', 10);
    payer.inventory.add('dried_meat', 4);
    const stopped = vi.fn();
    const before = [telemetry.get('tax_collected'), telemetry.get('tribute_delivered')];
    const practice = payer.lately.get('render') ?? 0;
    for (const secondLeg of [false, true]) {
      const target = secondLeg ? temple : home;
      standIn(payer, target);
      payer.action = 'render'; payer.order = 'render';
      payer.targetBuildingId = target.id;
      payer.targetItemId = 'dried_meat'; payer.targetItemCount = 2;
      if (secondLeg) {
        payer.renderTo = temple.id;
        payer.renderGoods = { itemId: 'dried_meat', count: 2 };
      }
      actionSystem.execute(payer, { ...actionCtx, onStopped: stopped });
      expect(stopped).toHaveBeenLastCalledWith(payer, 'render', 'module_disabled');
      expect(payer.action).toBe('idle');
      expect(payer.order).toBeNull();
      expect(payer.renderTo).toBeNull();
      expect(payer.renderGoods).toBeNull();
      expect(home.store.count('dried_meat')).toBe(10);
      expect(temple.store.count('dried_meat')).toBe(0);
      expect(payer.inventory.count('dried_meat')).toBe(4);
      expect(payer.lately.get('render') ?? 0).toBe(practice);
      expect([telemetry.get('tax_collected'), telemetry.get('tribute_delivered')]).toEqual(before);
    }
  });

  it('persists both startup switches and rejects the unported world root', () => {
    const a = new Simulation({ ...TWO, disabledModules: ['politicalDues', 'localBarter'] });
    for (let i = 0; i < 80; i++) a.step();
    const checkpoint = JSON.parse(JSON.stringify(record(a)));
    expect(checkpoint.config.disabledModules).toEqual(['localBarter', 'politicalDues']);
    const b = Simulation.fromCheckpointRecord(checkpoint);
    expect(record(b)).toEqual(record(a));
    for (let i = 0; i < 80; i++) { a.step(); b.step(); }
    expect(record(b)).toEqual(record(a));
    expect(() => new WorldState({ ...TWO, disabledModules: OFF })).toThrow(/standalone detailed laboratory/);
  });
});
