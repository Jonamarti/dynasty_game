/** Isolated QA session. No DOM, no access to the live browser world.
 * All edits take place on a candidate reconstructed from a canonical checkpoint. */
import { Simulation } from '../sim/core/Simulation.ts';
import { MAX_TRACE_TICKS, traceNpc } from './NpcTrace.ts';
import { toCheckpointRecord, type CheckpointRecord } from '../sim/persistence/CheckpointRecords.ts';
import { canTake } from '../sim/core/Carry.ts';
import { ITEMS } from '../sim/entities/Item.ts';
import { isHerd, isTrap, type Building } from '../sim/entities/Building.ts';
import { SKILLS, type Person, type Skill } from '../sim/entities/Person.ts';
import { TECH, prerequisitesMet, type Tech } from '../sim/knowledge/Tech.ts';

const NEEDS = ['hunger', 'thirst', 'fatigue', 'cold', 'company'] as const;
type Need = typeof NEEDS[number];
const MAX_STEPS = 1000;
// These are actual end-of-tick survival action IDs, not requests to the AI.
const WATCH_ACTIONS = ['idle', 'eat', 'drink', 'ask_water', 'explore',
  'forage', 'pick', 'hunt', 'reap', 'pickup', 'take', 'store', 'bring_food',
  'give', 'nurse', 'sleep', 'rest', 'shelter', 'craft'] as const;
const MAX_SNAPSHOTS = 4;
const MAX_HISTORY = 100;
const MAX_COMMAND_LENGTH = 256;

const HELP = {
  'help': 'help',
  'npc.list': 'npc.list',
  'npc.inspect': 'npc.inspect <id>',
  'npc.trace': 'npc.trace <id> <1..60 ticks>',
  'npc.need.set': 'npc.need.set <id> <hunger|thirst|fatigue|cold|company> <0..100>',
  'npc.health.set': 'npc.health.set <id> <1..100>',
  'npc.skill.set': 'npc.skill.set <id> <skill> <0..100>',
  'npc.tech.grant': 'npc.tech.grant <id> <tech>',
  'npc.belief.observe': 'npc.belief.observe <id> <eat:food|sick:food> <value> <alpha>',
  'npc.eat': 'npc.eat <id> <food>',
  'inventory.add': 'inventory.add <id> <food> <positive amount>',
  'inventory.remove': 'inventory.remove <id> <food> <positive amount>',
  'storage.list': 'storage.list',
  'storage.inspect': 'storage.inspect <building id>',
  'storage.add': 'storage.add <building id> <food> <positive amount>',
  'storage.remove': 'storage.remove <building id> <food> <positive amount>',
  'time.step': 'time.step <1..1000>',
  'time.until.need': 'time.until.need <id> <hunger|thirst|fatigue|cold|company> <at-least|at-most> <0..100> <1..1000>',
  'time.until.action': 'time.until.action <id> <survival action> <1..1000>',
  'snapshot.save': 'snapshot.save <name>',
  'snapshot.load': 'snapshot.load <name>',
  'world.validate': 'world.validate',
} as const;
type Command = keyof typeof HELP;
export type DebugResult = { ok: true; value: unknown } | { ok: false; error: string };
export interface DebugEntry { command: string; tickBefore: number; tickAfter: number; result: DebugResult }

function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RangeError(message);
}
function numberArg(raw: string | undefined, min: number, max: number, integer = false): number {
  requireValue(raw !== undefined && /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(raw), 'Invalid numeric argument');
  const n = Number(raw);
  requireValue(Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isSafeInteger(n)), 'Number outside allowed range');
  return n;
}
function nameArg(raw: string | undefined): string {
  requireValue(raw !== undefined && /^[a-zA-Z0-9_-]{1,32}$/.test(raw), 'Invalid snapshot name');
  return raw;
}
function arity(args: string[], n: number): void { requireValue(args.length === n, 'Incorrect number of arguments'); }
function actor(sim: Simulation, raw: string | undefined, living = false): Person {
  const id = numberArg(raw, 1, Number.MAX_SAFE_INTEGER, true);
  const p = sim.peopleById.get(id);
  requireValue(p && (!living || (p.alive && sim.people.includes(p))), 'No matching active living person');
  return p;
}
function storage(sim: Simulation, raw: string | undefined): Building {
  const id = numberArg(raw, 1, Number.MAX_SAFE_INTEGER, true);
  const building = sim.buildingsById.get(id);
  requireValue(building && building.def.storage > 0, 'No matching storage building');
  return building;
}
function editableStorage(building: Building): boolean {
  // Pens and traps have living stock, draft reservations and production
  // contracts. Fixture injection must not bypass those systems.
  return building.complete && !building.ruined && !isHerd(building.def) && !isTrap(building.def);
}
function describeStorage(building: Building) {
  return {
    id: building.id, type: building.def.id, ownerBandId: building.ownerBandId,
    x: building.x, y: building.y, complete: building.complete, ruined: building.ruined,
    capacity: building.def.storage, free: building.storageFree,
    editable: editableStorage(building), contents: building.store.entries(),
  };
}
function describe(p: Person) {
  return {
    id: p.id, name: p.name, alive: p.alive, age: p.age,
    bandId: p.bandId, householdId: p.householdId, x: p.x, y: p.y,
    health: p.health, needs: { ...p.needs },
    inventory: p.inventory.entries(), action: p.action, order: p.order,
    targetItemId: p.targetItemId, targetItemCount: p.targetItemCount,
    targetX: p.targetX, targetY: p.targetY, targetBuildingId: p.targetBuildingId,
    targetPersonId: p.targetPersonId, targetNodeId: p.targetNodeId,
    targetTreeId: p.targetTreeId, targetPileId: p.targetPileId,
    targetAnimalId: p.targetAnimalId, targetRecipe: p.targetRecipe,
    actionTimer: p.actionTimer, workedTicks: p.workedTicks,
    lastActionTick: p.lastActionTick, carrying: p.carrying, capacity: p.carryCapacity,
    commitment: p.commitment === null ? null : { ...p.commitment },
    skills: { ...p.skills }, knownTech: [...p.knownTech], techLevel: [...p.techLevel],
    ideas: p.ideas.map(idea => ({ ...idea })), conditions: p.conditions.map(c => ({ ...c })),
    beliefs: [...p.beliefs.entries()].map(([key, value]) => [key, { ...value }]),
    causeOfDeath: p.causeOfDeath,
  };
}

/** Observe at the initial boundary and after each real simulation tick.
 * No scoring, action forcing, extra RNG draws or intermediate checkpoint loads.
 * A timeout is a valid observation, not an edit failure. */
function stepUntil(sim: Simulation, id: number, limit: number,
    matches: (p: Person) => boolean, observed: (p: Person) => number | string) {
  let steps = 0;
  while (true) {
    const p = sim.peopleById.get(id);
    const status = !p ? 'actor_unavailable' : !p.alive ? 'dead' :
      !sim.people.includes(p) ? 'actor_unavailable' :
      matches(p) ? 'matched' : steps === limit ? 'limit' : null;
    if (status !== null) {
      return { id, status, steps, tick: sim.time.tick,
        observed: p ? observed(p) : null, action: p?.action ?? null,
        targetBuildingId: p?.targetBuildingId ?? null,
        causeOfDeath: p?.causeOfDeath ?? null };
    }
    sim.step();
    steps++;
  }
}

/** Owns a separate simulation, never a reference to a caller's live game.
 * Construct only from a new standalone config or an explicitly supplied standalone fixture.
 * Browser save separation and world-root support are separate integration tasks. */
export class DebugSession {
  #sim: Simulation;
  #snapshots = new Map<string, CheckpointRecord>();
  #history: DebugEntry[] = [];
  private constructor(sim: Simulation) { this.#sim = sim; }
  static fromCheckpoint(record: unknown): DebugSession {
    return new DebugSession(Simulation.fromCheckpointRecord(structuredClone(record)));
  }
  static create(config: ConstructorParameters<typeof Simulation>[0] = {}): DebugSession {
    return new DebugSession(new Simulation(config));
  }
  get tick(): number { return this.#sim.time.tick; }
  listCommands(): string[] { return Object.values(HELP); }
  listPeople() {
    return [...this.#sim.peopleById.values()].map(p => ({ id: p.id, name: p.name, alive: p.alive, bandId: p.bandId }));
  }
  checkpoint(): CheckpointRecord { return structuredClone(toCheckpointRecord(this.#sim)); }
  history(): DebugEntry[] { return structuredClone(this.#history); }
  inspect(id: number) { return structuredClone(describe(actor(this.#sim, String(id)))); }
  private edit(fn: (candidate: Simulation) => unknown): unknown {
    const candidate = Simulation.fromCheckpointRecord(this.checkpoint());
    const value = fn(candidate);
    // Canonical cross-record validation before swapping the private owner.
    toCheckpointRecord(candidate);
    this.#sim = candidate;
    return value;
  }
  execute(command: string): DebugResult {
    const tickBefore = this.tick;
    let result: DebugResult;
    try {
      requireValue(typeof command === 'string' && command.length <= MAX_COMMAND_LENGTH, 'Invalid command length');
      const [verb, ...args] = command.trim().split(/\s+/);
      requireValue(verb !== undefined && Object.hasOwn(HELP, verb), 'Unknown command');
      result = { ok: true, value: this.run(verb as Command, args) };
    } catch (error) {
      result = { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
    const entry = { command: typeof command === 'string' ? command.slice(0, MAX_COMMAND_LENGTH) : '[invalid]', tickBefore, tickAfter: this.tick, result };
    this.#history.push(structuredClone(entry));
    if (this.#history.length > MAX_HISTORY) this.#history.shift();
    return structuredClone(result);
  }
  private run(verb: Command, args: string[]): unknown {
    switch (verb) {
      case 'help': arity(args, 0); return this.listCommands();
      case 'npc.list':
        arity(args, 0);
        return this.listPeople();
      case 'npc.inspect': arity(args, 1); return describe(actor(this.#sim, args[0]));
      case 'npc.trace': {
        arity(args, 2);
        const id = actor(this.#sim, args[0], true).id;
        const ticks = numberArg(args[1], 1, MAX_TRACE_TICKS, true);
        return this.edit(sim => traceNpc(sim, actor(sim, String(id), true), ticks));
      }
      case 'npc.need.set': {
        arity(args, 3);
        requireValue(NEEDS.includes(args[1] as Need), 'Unknown need');
        const need = args[1] as Need, value = numberArg(args[2], 0, 100);
        actor(this.#sim, args[0], true);
        return this.edit(sim => {
          const p = actor(sim, args[0], true), before = p.needs[need];
          p.needs[need] = value;
          return { id: p.id, need, before, after: value, forced: true };
        });
      }
      case 'npc.health.set': {
        arity(args, 2);
        // Zero health and death are distinct lifecycle operations, not a scalar edit.
        const value = numberArg(args[1], 1, 100);
        actor(this.#sim, args[0], true);
        return this.edit(sim => {
          const p = actor(sim, args[0], true), before = p.health;
          p.health = value;
          return { id: p.id, before, after: value, forced: true };
        });
      }
      case 'npc.skill.set': {
        arity(args, 3);
        requireValue(SKILLS.includes(args[1] as Skill), 'Unknown skill');
        const skill = args[1] as Skill, value = numberArg(args[2], 0, 100);
        actor(this.#sim, args[0], true);
        return this.edit(sim => {
          const p = actor(sim, args[0], true), before = p.skills[skill];
          p.skills[skill] = value;
          return { id: p.id, skill, before, after: value, forced: true };
        });
      }
      case 'npc.tech.grant': {
        arity(args, 2);
        requireValue(args[1] !== undefined && Object.hasOwn(TECH, args[1]), 'Unknown technology');
        const tech = args[1] as Tech;
        actor(this.#sim, args[0], true);
        return this.edit(sim => {
          const p = actor(sim, args[0], true);
          const alreadyKnown = p.knownTech.has(tech);
          if (!alreadyKnown) {
            requireValue(prerequisitesMet(tech, p.knownTech), 'Grant prerequisites first');
            // Fixture preparation, not a discovery, lesson or recovered record.
            p.knownTech.add(tech);
            if (!p.techLevel.has(tech)) p.techLevel.set(tech, 0);
            p.ideas = p.ideas.filter(idea => idea.tech !== tech);
          }
          return { id: p.id, tech, alreadyKnown, forced: true };
        });
      }
      case 'npc.belief.observe': {
        arity(args, 4);
        const key = args[1] ?? '';
        const match = /^(eat|sick):([a-z_]+)$/.exec(key);
        requireValue(match && Object.hasOwn(ITEMS, match[2]!) && ITEMS[match[2]!]!.nutrition > 0,
          'Only food expectation and illness observations are supported');
        const observed = numberArg(args[2], 0, match[1] === 'sick' ? 1 : 1000);
        const alpha = numberArg(args[3], 0.000001, 1);
        actor(this.#sim, args[0], true);
        return this.edit(sim => {
          const p = actor(sim, args[0], true);
          const before = structuredClone(p.beliefs.get(key) ?? null);
          // Synthetic evidence is tagged told, not a personal meal or witness event.
          p.beliefs.learn(key, observed, alpha, 'told', sim.time.tick);
          return { id: p.id, key, before, after: { ...p.beliefs.get(key) }, forced: true };
        });
      }
      case 'npc.eat': {
        arity(args, 2);
        const item = args[1] ?? '';
        requireValue(Object.hasOwn(ITEMS, item) && ITEMS[item]!.nutrition > 0, 'Unknown food');
        actor(this.#sim, args[0], true);
        return this.edit(sim => {
          const p = actor(sim, args[0], true);
          const before = { amount: p.inventory.count(item), needs: { ...p.needs },
            conditions: p.conditions.map(c => ({ ...c })) };
          requireValue(sim.eatItem(p, item), 'Meal refused: no available portion');
          return { id: p.id, item, before, after: { amount: p.inventory.count(item),
            needs: { ...p.needs }, conditions: p.conditions.map(c => ({ ...c })) }, forced: false };
        });
      }
      case 'inventory.add':
      case 'inventory.remove': {
        arity(args, 3);
        const item = args[1]!;
        requireValue(Object.hasOwn(ITEMS, item) && ITEMS[item]!.nutrition > 0 &&
          !ITEMS[item]!.garment && !ITEMS[item]!.container, 'Initial toolkit accepts ordinary food stacks only');
        const amount = numberArg(args[2], 0.000001, 1000);
        actor(this.#sim, args[0], true);
        return this.edit(sim => {
          const p = actor(sim, args[0], true), before = p.inventory.count(item);
          // No silent partial transfers or equipment side effects.
          if (verb === 'inventory.add') {
            requireValue(canTake(p, sim.config.carry, item, amount), 'Insufficient carrying capacity');
            p.inventory.add(item, amount);
          } else {
            requireValue(before >= amount, 'Insufficient food in inventory');
            requireValue(p.inventory.remove(item, amount) === amount, 'Unexpected partial removal');
          }
          return { id: p.id, item, before, after: p.inventory.count(item), amount, forced: true };
        });
      }
      case 'storage.list':
        arity(args, 0);
        return this.#sim.buildings.filter(b => b.def.storage > 0).map(describeStorage);
      case 'storage.inspect':
        arity(args, 1);
        return describeStorage(storage(this.#sim, args[0]));
      case 'storage.add':
      case 'storage.remove': {
        arity(args, 3);
        const item = args[1] ?? '';
        requireValue(Object.hasOwn(ITEMS, item) && ITEMS[item]!.nutrition > 0 &&
          !ITEMS[item]!.garment && !ITEMS[item]!.container, 'Only ordinary food stacks are supported');
        const amount = numberArg(args[2], 0.000001, 1000);
        requireValue(editableStorage(storage(this.#sim, args[0])), 'Storage is not editable');
        return this.edit(sim => {
          const building = storage(sim, args[0]), before = building.store.count(item);
          requireValue(editableStorage(building), 'Storage is not editable');
          if (verb === 'storage.add') {
            requireValue(amount <= building.storageFree, 'Insufficient storage capacity');
            building.store.add(item, amount);
          } else {
            requireValue(before >= amount, 'Insufficient food in storage');
            requireValue(building.store.remove(item, amount) === amount, 'Unexpected partial removal');
          }
          // This is synthetic fixture preparation, not a transfer or a real
          // delivery. No actor, permission, production or meal is fabricated.
          return { id: building.id, item, before, after: building.store.count(item),
            amount, forced: true };
        });
      }
      case 'time.step': {
        arity(args, 1);
        const steps = numberArg(args[0], 1, MAX_STEPS, true);
        return this.edit(sim => {
          for (let i = 0; i < steps; i++) sim.step();
          return { steps, tick: sim.time.tick };
        });
      }
      case 'time.until.need': {
        arity(args, 5);
        requireValue(NEEDS.includes(args[1] as Need), 'Unknown need');
        const need = args[1] as Need, comparison = args[2];
        requireValue(comparison === 'at-least' || comparison === 'at-most', 'Unknown comparison');
        const threshold = numberArg(args[3], 0, 100);
        const limit = numberArg(args[4], 1, MAX_STEPS, true);
        const id = actor(this.#sim, args[0], true).id;
        return this.edit(sim => stepUntil(sim, id, limit,
          p => comparison === 'at-least' ? p.needs[need] >= threshold : p.needs[need] <= threshold,
          p => p.needs[need]));
      }
      case 'time.until.action': {
        arity(args, 3);
        const action = args[1] as typeof WATCH_ACTIONS[number];
        requireValue(WATCH_ACTIONS.includes(action), 'Unknown or unsupported survival action');
        const limit = numberArg(args[2], 1, MAX_STEPS, true);
        const id = actor(this.#sim, args[0], true).id;
        return this.edit(sim => stepUntil(sim, id, limit, p => p.action === action, p => p.action));
      }
      case 'snapshot.save': {
        arity(args, 1);
        const name = nameArg(args[0]);
        requireValue(this.#snapshots.has(name) || this.#snapshots.size < MAX_SNAPSHOTS, 'Snapshot limit reached');
        this.#snapshots.set(name, this.checkpoint());
        return { name, tick: this.tick };
      }
      case 'snapshot.load': {
        arity(args, 1);
        const name = nameArg(args[0]), record = this.#snapshots.get(name);
        requireValue(record, 'Unknown snapshot');
        this.#sim = Simulation.fromCheckpointRecord(structuredClone(record));
        return { name, tick: this.tick };
      }
      case 'world.validate': arity(args, 0); this.checkpoint(); return { valid: true, scope: 'canonical checkpoint contracts' };
    }
  }
}

/** Replay from an explicit checkpoint; stop at first refusal. No ordinary
 * gameplay occurs between commands, so this trace is reproducible. */
export function runDebugScenario(record: unknown, commands: readonly string[]) {
  requireValue(Array.isArray(commands) && commands.length <= MAX_HISTORY, 'Too many scenario commands');
  const session = DebugSession.fromCheckpoint(record);
  const results: DebugResult[] = [];
  for (const command of commands) {
    const result = session.execute(command);
    results.push(result);
    if (!result.ok) break;
  }
  return { results, checkpoint: session.checkpoint(), history: session.history() };
}
