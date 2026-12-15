import { describe, expect, it } from 'vitest';
import { DebugSession, runDebugScenario } from '../../debug/DebugSession.ts';
import { Simulation } from '../core/Simulation.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

const config = { seed: 'debug-lab', world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
  population: { bands: 1, peoplePerBand: 4 } };
function fixture() {
  const sim = new Simulation(config);
  const person = sim.livingPeople().find(p => !p.isChild)!;
  // Controlled fixture, not a toolkit operation: start with an empty pack.
  for (const [id, n] of person.inventory.entries()) person.inventory.remove(id, n);
  const record = toCheckpointRecord(sim);
  return { sim, record, id: person.id, session: DebugSession.fromCheckpoint(record) };
}

describe('M16 #170: isolated developer commands', () => {
  it('inspects cloned values without editing the owner or source fixture', () => {
    const { sim, session, id, record } = fixture();
    const inspected = session.inspect(id);
    inspected.needs.hunger = 99;
    inspected.inventory.push(['meat', 100]);
    expect(session.checkpoint()).toEqual(record);
    expect(toCheckpointRecord(sim)).toEqual(record);
  });
  it('sets only registered needs and positive health on the isolated actor', () => {
    const { sim, session, id } = fixture();
    const original = sim.peopleById.get(id)!.needs.hunger;
    expect(session.execute('npc.need.set '+id+' hunger 95').ok).toBe(true);
    expect(session.execute('npc.health.set '+id+' 70').ok).toBe(true);
    expect(session.inspect(id).needs.hunger).toBe(95);
    expect(session.inspect(id).health).toBe(70);
    expect(sim.peopleById.get(id)!.needs.hunger).toBe(original);
    expect(session.execute('world.validate').ok).toBe(true);
  });
  it('adds and removes exact food portions without silent partial changes', () => {
    const { session, id } = fixture();
    expect(session.execute('inventory.add '+id+' berries 1').ok).toBe(true);
    expect(session.execute('inventory.remove '+id+' berries 0.25').ok).toBe(true);
    expect(session.inspect(id).inventory).toContainEqual(['berries', 0.75]);
    const before = session.checkpoint();
    expect(session.execute('inventory.remove '+id+' berries 1').ok).toBe(false);
    expect(session.execute('inventory.add '+id+' berries 1000').ok).toBe(false);
    expect(session.checkpoint()).toEqual(before);
  });
  it('rejects invalid IDs, numbers, property names and dangerous or unsupported commands atomically', () => {
    const { session, id, record } = fixture();
    for (const cmd of [
      'npc.need.set '+id+' hunger NaN', 'npc.need.set '+id+' hunger Infinity',
      'npc.need.set '+id+' hunger 101', 'npc.need.set '+id+' __proto__ 50',
      'npc.health.set '+id+' 0', 'npc.need.set 999999 hunger 50',
      'inventory.add '+id+' constructor 1', 'inventory.add '+id+' berries -1',
      'inventory.add '+id+' berries 1 extra', 'time.step 1001', 'time.step 0',
      'constructor', 'snapshot.load missing', 'npc.kill '+id,
    ]) expect(session.execute(cmd).ok, cmd).toBe(false);
    expect(session.checkpoint()).toEqual(record);
  });
  it('advances the real clock, restores and continues exactly from a named snapshot', () => {
    const { session, id } = fixture();
    expect(session.execute('npc.need.set '+id+' thirst 75').ok).toBe(true);
    expect(session.execute('snapshot.save before').ok).toBe(true);
    const start = session.checkpoint(), tick = session.tick;
    expect(session.execute('time.step 20').ok).toBe(true);
    expect(session.tick).toBe(tick + 20);
    const after = session.checkpoint();
    expect(session.execute('snapshot.load before').ok).toBe(true);
    expect(session.checkpoint()).toEqual(start);
    expect(session.execute('time.step 20').ok).toBe(true);
    expect(session.checkpoint()).toEqual(after);
  });
  it('replays identical fixtures and stops at the first invalid command', () => {
    const { record, id } = fixture();
    const commands = ['npc.need.set '+id+' hunger 95', 'inventory.add '+id+' berries 1',
      'time.step 30', 'npc.need.set '+id+' thirst Infinity', 'time.step 1'];
    const a = runDebugScenario(record, commands), b = runDebugScenario(record, commands);
    expect(a).toEqual(b);
    expect(a.results.map(r => r.ok)).toEqual([true, true, true, false]);
    expect(a.checkpoint.lastAdvancedTick).toBe(record.lastAdvancedTick + 30);
  });
  it('sets only registered skill values, without crediting practice', () => {
    const { session, id, sim } = fixture();
    const before = sim.peopleById.get(id)!.skills.hunt;
    expect(session.execute('npc.skill.set '+id+' hunt 100').ok).toBe(true);
    expect(session.inspect(id).skills.hunt).toBe(100);
    expect(sim.peopleById.get(id)!.skills.hunt).toBe(before);
    const checkpoint = session.checkpoint();
    for (const command of ['npc.skill.set '+id+' hunt 101', 'npc.skill.set '+id+' __proto__ 10'])
      expect(session.execute(command).ok).toBe(false);
    expect(session.checkpoint()).toEqual(checkpoint);
  });
  it('grants a real technology with explicit prerequisites, and does not invent a discovery event', () => {
    const { sim, id } = fixture();
    const actor = sim.peopleById.get(id)!;
    actor.knownTech.delete('firemaking');
    actor.knownTech.delete('cooking');
    actor.techLevel.delete('cooking');
    const session = DebugSession.fromCheckpoint(toCheckpointRecord(sim));
    const before = session.checkpoint();
    expect(session.execute('npc.tech.grant '+id+' cooking').ok).toBe(false);
    expect(session.checkpoint()).toEqual(before);
    expect(session.execute('npc.tech.grant '+id+' plant_lore').ok).toBe(true);
    expect(session.inspect(id).knownTech).toContain('plant_lore');
    expect(session.inspect(id).techLevel).toContainEqual(['plant_lore', 0]);
    expect(session.execute('npc.tech.grant '+id+' plant_lore').ok).toBe(true);
    expect(session.execute('npc.tech.grant '+id+' fake_tech').ok).toBe(false);
  });
  it('prepares synthetic food evidence via existing belief learning without eating anything', () => {
    const { session, id } = fixture();
    const before = session.inspect(id);
    expect(session.execute('npc.belief.observe '+id+' sick:meat 1 0.7').ok).toBe(true);
    const observed = session.inspect(id);
    expect(observed.beliefs).toContainEqual(['sick:meat', { value: 1, confidence: 0.7, source: 'told', tick: session.tick }]);
    expect(observed.inventory).toEqual(before.inventory);
    expect(observed.conditions).toEqual(before.conditions);
    expect(observed.needs).toEqual(before.needs);
    const checkpoint = session.checkpoint();
    for (const command of ['npc.belief.observe '+id+' sick:meat 2 0.7',
      'npc.belief.observe '+id+' sick:meat 1 0', 'npc.belief.observe '+id+' eat:constructor 10 1',
      'npc.belief.observe '+id+' arbitrary:meat 1 1']) expect(session.execute(command).ok).toBe(false);
    expect(session.checkpoint()).toEqual(checkpoint);
  });
  it('executes a real meal with the same state and RNG as the normal inventory eat action', () => {
    const { session, id } = fixture();
    expect(session.execute('npc.need.set '+id+' hunger 90').ok).toBe(true);
    expect(session.execute('inventory.add '+id+' meat 1').ok).toBe(true);
    const start = session.checkpoint();
    const reference = Simulation.fromCheckpointRecord(start);
    expect(reference.eatItem(reference.peopleById.get(id)!, 'meat')).toBe(true);
    expect(session.execute('npc.eat '+id+' meat').ok).toBe(true);
    expect(session.checkpoint()).toEqual(toCheckpointRecord(reference));
    const after = session.checkpoint();
    expect(session.execute('npc.eat '+id+' meat').ok).toBe(false);
    expect(session.checkpoint()).toEqual(after);
    const replay = DebugSession.fromCheckpoint(start);
    expect(replay.execute('npc.eat '+id+' meat').ok).toBe(true);
    expect(replay.checkpoint()).toEqual(after);
  });
  it('bounds named snapshots and returns detached command history', () => {
    const { session } = fixture();
    for (const name of ['a','b','c','d']) expect(session.execute('snapshot.save '+name).ok).toBe(true);
    expect(session.execute('snapshot.save e').ok).toBe(false);
    expect(session.execute('snapshot.save a').ok).toBe(true);
    const history = session.history();
    history.length = 0;
    expect(session.history()).toHaveLength(6);
  });
});

describe('M16 #170: isolated storage fixture controls', () => {
  function pantryFixture() {
    const { sim, id } = fixture();
    const actor = sim.peopleById.get(id)!;
    // Use real placement (and its spatial/ownership registration), not a
    // detached building inserted into only one collection.
    let pantry: ReturnType<Simulation['place']> = null;
    for (let y = 1; y < sim.world.height - 3 && !pantry; y++) {
      for (let x = 1; x < sim.world.width - 3 && !pantry; x++) {
        pantry = sim.place('stockpile', x, y, actor.bandId);
      }
    }
    if (!pantry) throw new Error('fixture could not place a stockpile');
    const record = toCheckpointRecord(sim);
    return { sim, id, pantry, record, session: DebugSession.fromCheckpoint(record) };
  }

  it('lists and inspects actual storage without exposing mutable stock', () => {
    const { session, pantry, record } = pantryFixture();
    const list = session.execute('storage.list');
    expect(list.ok).toBe(true);
    if (!list.ok) throw new Error(list.error);
    expect(list.value).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: pantry.id, type: 'stockpile', complete: true, editable: true }),
    ]));
    const result = session.execute('storage.inspect '+pantry.id);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    const value = result.value as { contents: [string, number][] };
    value.contents.push(['berries', 90]);
    expect(session.checkpoint()).toEqual(record);
  });

  it('adds and removes exact fractional food without changing the source simulation or actor', () => {
    const { session, sim, id, pantry, record } = pantryFixture();
    const beforeActor = session.inspect(id);
    expect(session.execute('storage.add '+pantry.id+' berries 1.5').ok).toBe(true);
    expect(session.execute('storage.remove '+pantry.id+' berries 0.25').ok).toBe(true);
    expect(session.execute('storage.inspect '+pantry.id)).toMatchObject({
      ok: true, value: { contents: [['berries', 1.25]], free: pantry.def.storage - 1.25 },
    });
    expect(session.inspect(id)).toEqual(beforeActor);
    expect(toCheckpointRecord(sim)).toEqual(record);
    expect(session.execute('world.validate').ok).toBe(true);
  });

  it('rejects excess capacity, unavailable stock, invalid values and unfinished sites atomically', () => {
    const { session, sim, pantry } = pantryFixture();
    const unfinished = sim.buildings.find(b => b.def.storage > 0 && !b.complete);
    if (!unfinished) throw new Error('fixture has no unfinished storage site');
    expect(session.execute('storage.add '+pantry.id+' berries '+pantry.def.storage).ok).toBe(true);
    const before = session.checkpoint();
    for (const command of [
      'storage.add '+pantry.id+' berries 0.25',
      'storage.remove '+pantry.id+' berries '+(pantry.def.storage+1),
      'storage.remove '+pantry.id+' fish 1',
      'storage.add '+pantry.id+' berries NaN',
      'storage.add '+pantry.id+' constructor 1',
      'storage.add '+pantry.id+' sticks 1',
      'storage.add 999999 berries 1',
      'storage.add '+unfinished.id+' berries 1',
      'storage.remove '+unfinished.id+' berries 1',
    ]) expect(session.execute(command).ok, command).toBe(false);
    expect(session.checkpoint()).toEqual(before);
  });

  it('replays a stock depletion and replenishment fixture including ordinary ticks', () => {
    const { session, pantry, record, id } = pantryFixture();
    const commands = [
      'npc.need.set '+id+' hunger 90',
      'storage.add '+pantry.id+' berries 3',
      'storage.remove '+pantry.id+' berries 3',
      'storage.add '+pantry.id+' fish 2',
      'time.step 20',
    ];
    const a = runDebugScenario(record, commands), b = runDebugScenario(record, commands);
    expect(a.results.map(r => r.ok)).toEqual(commands.map(() => true));
    expect(a).toEqual(b);
    expect(session.checkpoint()).toEqual(record);
  });
});

describe('M16 #170: bounded end-of-tick survival watches', () => {
  it('exposes actual action target IDs, timer and capacity without leaking mutable state', () => {
    const { sim, session, id, record } = fixture();
    const p = sim.peopleById.get(id)!;
    expect(session.inspect(id)).toMatchObject({
      targetBuildingId: p.targetBuildingId, targetNodeId: p.targetNodeId,
      targetPersonId: p.targetPersonId, targetItemCount: p.targetItemCount,
      actionTimer: p.actionTimer, carrying: p.carrying, capacity: p.carryCapacity,
    });
    expect(session.checkpoint()).toEqual(record);
  });

  it('returns immediately if a need threshold is already satisfied', () => {
    const { session, id } = fixture();
    expect(session.execute('npc.need.set '+id+' hunger 95').ok).toBe(true);
    const before = session.checkpoint(), tick = session.tick;
    expect(session.execute('time.until.need '+id+' hunger at-least 95 20')).toMatchObject({
      ok: true, value: { status: 'matched', steps: 0, tick, observed: 95 },
    });
    expect(session.execute('time.until.need '+id+' hunger at-most 95 20')).toMatchObject({
      ok: true, value: { status: 'matched', steps: 0, tick, observed: 95 },
    });
    expect(session.checkpoint()).toEqual(before);
  });

  it('stops at the first qualifying hunger boundary and matches ordinary stepping', () => {
    const { session, id } = fixture();
    expect(session.execute('npc.need.set '+id+' hunger 0').ok).toBe(true);
    const reference = Simulation.fromCheckpointRecord(session.checkpoint());
    const limit = 80, threshold = 0.001;
    let steps = 0;
    while (steps < limit && reference.peopleById.get(id)!.needs.hunger < threshold) {
      reference.step(); steps++;
    }
    expect(steps).toBeGreaterThan(0);
    expect(steps).toBeLessThan(limit);
    expect(reference.peopleById.get(id)!.needs.hunger).toBeGreaterThanOrEqual(threshold);
    expect(session.execute('time.until.need '+id+' hunger at-least 0.001 80')).toMatchObject({
      ok: true, value: { status: 'matched', steps, tick: reference.time.tick,
        observed: reference.peopleById.get(id)!.needs.hunger },
    });
    expect(session.checkpoint()).toEqual(toCheckpointRecord(reference));
  });

  it('returns an honest limit and advances exactly the requested ticks', () => {
    const { session, id } = fixture();
    expect(session.execute('npc.need.set '+id+' hunger 0').ok).toBe(true);
    const reference = Simulation.fromCheckpointRecord(session.checkpoint());
    reference.step();
    expect(reference.peopleById.get(id)!.needs.hunger).toBeLessThan(100);
    expect(session.execute('time.until.need '+id+' hunger at-least 100 1')).toMatchObject({
      ok: true, value: { status: 'limit', steps: 1, tick: reference.time.tick },
    });
    expect(session.checkpoint()).toEqual(toCheckpointRecord(reference));
  });

  it('observes an actual food withdrawal action or the exact limit without forcing a decision', () => {
    const { session, id } = fixture();
    const reference = Simulation.fromCheckpointRecord(session.checkpoint());
    let steps = 0;
    while (steps < 40 && reference.peopleById.get(id)!.action !== 'take') {
      reference.step(); steps++;
    }
    const p = reference.peopleById.get(id)!;
    expect(session.execute('time.until.action '+id+' take 40')).toMatchObject({
      ok: true, value: { status: p.action === 'take' ? 'matched' : 'limit',
        steps, tick: reference.time.tick, action: p.action, targetBuildingId: p.targetBuildingId },
    });
    expect(session.checkpoint()).toEqual(toCheckpointRecord(reference));
  });

  it('rejects invalid watches atomically, and replays bounded watches identically', () => {
    const { session, record, id } = fixture();
    for (const command of [
      'time.until.need '+id+' __proto__ at-least 90 10',
      'time.until.need '+id+' thirst greater 90 10',
      'time.until.need '+id+' thirst at-most NaN 10',
      'time.until.need '+id+' thirst at-most 100 0',
      'time.until.need '+id+' thirst at-most 100 1001',
      'time.until.action '+id+' fake_action 20',
      'time.until.action '+id+' take 1.5',
      'time.until.action 999999 take 20',
    ]) expect(session.execute(command).ok, command).toBe(false);
    expect(session.checkpoint()).toEqual(record);
    const commands = ['npc.need.set '+id+' thirst 80',
      'time.until.need '+id+' thirst at-most 0 20', 'time.until.action '+id+' drink 20'];
    const a = runDebugScenario(record, commands), b = runDebugScenario(record, commands);
    expect(a.results.map(r => r.ok)).toEqual([true, true, true]);
    expect(a).toEqual(b);
  });
});
