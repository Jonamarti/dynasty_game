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
