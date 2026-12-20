/** One detached checkpoint, never a second running owner of the saved world.
 * The live loader will have to rebind systems and rebuild spatial indexes; a
 * normal Simulation constructor cannot do that without generating another seed. */
import type { Simulation } from '../core/Simulation.ts';
import { DEFAULT_CONFIG, type SimConfig } from '../core/Config.ts';
import { normalizeDisabledModules, type ModuleId } from '../core/SimulationModules.ts';
import { IdSpace, type IdSpaceSnapshot, type IdKind } from '../core/IdSpace.ts';
import { TECH } from '../knowledge/Tech.ts';
import { toRosterRecord, fromRosterRecord, type RosterRecord, type RosterState } from './RosterRecords.ts';
import { toExecutionRecord, fromExecutionRecord, type ExecutionRecord, type ExecutionState } from './ExecutionRecords.ts';
import { toWorldTerrainRecord, fromWorldTerrainRecord, type WorldTerrainRecord } from './WorldRecords.ts';
import { toWorldObjectRecord, fromWorldObjectRecord, type WorldObjectRecord, type WorldObjectState } from './WorldObjectRecords.ts';
import { toLedgerRecord, fromLedgerRecord, type LedgerRecord, type LedgerState } from './LedgerRecords.ts';
import type { World } from '../core/World.ts';

/** Bump when the persisted checkpoint envelope changes incompatibly. */
export const CHECKPOINT_RECORD_VERSION = 1 as const;

export interface CheckpointRecord {
  readonly recordType: 'CheckpointRecord';
  readonly version: typeof CHECKPOINT_RECORD_VERSION;
  readonly lastAdvancedTick: number;
  readonly config: SimConfig;
  readonly ids: IdSpaceSnapshot;
  readonly roster: RosterRecord;
  readonly execution: ExecutionRecord;
  readonly terrain: WorldTerrainRecord;
  /** Present only when terrain changed after the last occupant sweep. */
  readonly lostGroundSweepPending?: true;
  readonly objects: WorldObjectRecord;
  readonly ledgers: LedgerRecord;
}
export interface CheckpointState {
  readonly lastAdvancedTick: number;
  readonly config: SimConfig;
  readonly ids: IdSpace;
  readonly roster: RosterState;
  readonly execution: ExecutionState;
  readonly world: World;
  readonly lostGroundSweepPending: boolean;
  readonly objects: WorldObjectState;
  readonly ledgers: LedgerState;
}
function invalid(reason: string): never { throw new TypeError(`Invalid checkpoint record: ${reason}`); }
function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function exact(value: Record<string, unknown>, keys: string[]): void {
  if (Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) invalid('unknown or missing fields');
}

/** Require the complete configuration rather than silently applying today's
 * defaults to an old checkpoint and changing its rules on the next tick. */
function copyConfig(input: unknown): SimConfig {
  const visit = (value: unknown, template: unknown, path: string): unknown => {
    if (path === 'config.seed') {
      if (typeof value !== 'string' && !(typeof value === 'number' && Number.isFinite(value))) invalid(path);
      return value;
    }
    if (path === 'config.population.startingTechByBand') {
      if (!Array.isArray(value) || value.some(band => !Array.isArray(band) ||
          band.some(tech => typeof tech !== 'string' || !Object.hasOwn(TECH, tech)))) invalid(path);
      return value.map(band => [...band]);
    }
    if (path === 'config.population.startingTechFew') {
      if (!Array.isArray(value) || value.some(entry => !object(entry) ||
          Object.keys(entry).sort().join(',') !== 'perBand,tech' ||
          typeof entry.tech !== 'string' || !Object.hasOwn(TECH, entry.tech) ||
          !Number.isSafeInteger(entry.perBand) || (entry.perBand as number) < 0)) invalid(path);
      return value.map(entry => ({ ...entry }));
    }
    if (Array.isArray(template)) {
      if (!Array.isArray(value)) invalid(path);
      for (let index = 0; index < value.length; index++) {
        if (!Object.hasOwn(value, index) || typeof value[index] !== 'string' || !Object.hasOwn(TECH, value[index])) invalid(path);
      }
      return [...value];
    }
    if (object(template)) {
      if (!object(value)) invalid(path);
      exact(value, Object.keys(template));
      return Object.fromEntries(Object.keys(template).map(key => [key, visit(value[key], template[key], `${path}.${key}`)]));
    }
    if (typeof template === 'boolean') {
      if (typeof value !== 'boolean') invalid(path);
    } else if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) invalid(path);
    return value;
  };
  // A checkpoint written before the other bands were slowed (M15 step 0) has no
  // `otherBandThinkInterval`. Rejecting it would lose every saved game; giving it
  // today's default would change its rules on the next tick, which is what this
  // function exists to prevent. Equal to `thinkInterval` is exactly the old rule:
  // nobody is slowed.
  if (object(input) && !Object.hasOwn(input, 'otherBandThinkInterval') && Object.hasOwn(input, 'thinkInterval')) {
    input = { ...input, otherBandThinkInterval: input.thinkInterval };
  }
  // Founder-tech fixtures were optional Config fields before checkpoints
  // required a complete shape. Their absence meant no extra starting knowledge.
  if (object(input) && object(input.population)) {
    const population = { ...input.population };
    if (!Object.hasOwn(population, 'startingTechByBand')) population.startingTechByBand = [];
    if (!Object.hasOwn(population, 'startingTechFew')) population.startingTechFew = [];
    input = { ...input, population };
  }
  // M15 B adds three AI settings. Only the exact earlier AI shape is migrated;
  // a partially missing or otherwise malformed config still fails the exact-key check.
  if (object(input) && object(input.ai) && Object.hasOwn(input.ai, 'choiceSpread') &&
      !Object.hasOwn(input.ai, 'commitmentEntryPressure') && !Object.hasOwn(input.ai, 'commitmentBreakMargin') &&
      !Object.hasOwn(input.ai, 'commitmentTieMargin')) {
    input = { ...input, ai: { ...input.ai, commitmentEntryPressure: DEFAULT_CONFIG.ai.commitmentEntryPressure,
      commitmentBreakMargin: DEFAULT_CONFIG.ai.commitmentBreakMargin, commitmentTieMargin: DEFAULT_CONFIG.ai.commitmentTieMargin,
    } };
  }
  // M15 phase 14c adds provisional autonomous heat-removal thresholds. An
  // exact earlier AI shape receives defaults only when all three fields are
  // absent; a partly written configuration remains invalid.
  if (object(input) && object(input.ai) && Object.hasOwn(input.ai, 'commitmentEntryPressure') &&
      Object.hasOwn(input.ai, 'commitmentBreakMargin') && Object.hasOwn(input.ai, 'commitmentTieMargin') &&
      !Object.hasOwn(input.ai, 'garmentHeatTemperature') && !Object.hasOwn(input.ai, 'garmentHeatCold') &&
      !Object.hasOwn(input.ai, 'garmentHeatWeight')) {
    input = { ...input, ai: { ...input.ai, garmentHeatTemperature: DEFAULT_CONFIG.ai.garmentHeatTemperature,
      garmentHeatCold: DEFAULT_CONFIG.ai.garmentHeatCold, garmentHeatWeight: DEFAULT_CONFIG.ai.garmentHeatWeight } };
  }
  // Missing light means a save written under daylight-independent rules.
  // Partial or malformed light settings still fail the exact-key validation.
  if (object(input) && !Object.hasOwn(input, 'light')) {
    input = { ...input, light: { ...DEFAULT_CONFIG.light, enabled: false } };
  }
  // 12d adds carried torch durations. Migrate only the exact older light
  // shape so malformed partial configs still fail validation below.
  if (object(input) && object(input.light) &&
      Object.keys(input.light).sort().join(',') === 'enabled,fineWorkDark,huntDark,nightFloor') {
    input = { ...input, light: { ...DEFAULT_CONFIG.light, ...input.light } };
  }
  // The full profile is represented by absence; disabled profiles carry an
  // explicit canonical list. Keep strict validation of every other field.
  let disabledModules: readonly ModuleId[] | undefined;
  if (object(input) && Object.hasOwn(input, 'disabledModules')) {
    const { disabledModules: requested, ...rest } = input;
    try { disabledModules = normalizeDisabledModules(requested); }
    catch (error) { invalid(String(error)); }
    if (!disabledModules || JSON.stringify(requested) !== JSON.stringify(disabledModules)) invalid('noncanonical disabled modules');
    input = rest;
  }
  const core = visit(input, DEFAULT_CONFIG, 'config') as SimConfig;
  const config: SimConfig = disabledModules ? { ...core, disabledModules } : core;
  for (const value of [config.light.nightFloor, config.light.fineWorkDark, config.light.huntDark]) {
    if (value > 1) invalid('light factors must be between zero and one');
  }
  if (config.ai.garmentHeatTemperature <= 0 || config.ai.garmentHeatTemperature > 1 ||
      config.ai.garmentHeatCold <= 0 || config.ai.garmentHeatCold > 100 || config.ai.garmentHeatWeight <= 0) {
    invalid('invalid garment heat settings');
  }
  for (const value of [config.light.torchTicks, config.light.fatTorchTicks]) {
    if (!Number.isSafeInteger(value) || value <= 0) invalid('torch fuel must be a positive whole number of ticks');
  }
  for (const value of [config.thinkInterval, config.otherBandThinkInterval, config.time.ticksPerDay, config.time.daysPerSeason,
    config.time.maxTicksPerFrame, config.world.width, config.world.height, config.world.chunkSize]) {
    if (!Number.isSafeInteger(value) || value <= 0) invalid('invalid scheduling or dimension configuration');
  }
  return config;
}

function validateState(state: CheckpointState): void {
  const { config, world, execution, ids, roster, objects, ledgers } = state;
  // These records each carry rules needed by their own detached methods. They
  // must agree before a later loader is allowed to join those methods together.
  const terrain = toWorldTerrainRecord(world);
  for (const [key, value] of Object.entries(config.world)) {
    if (terrain.config[key] !== value) invalid(`terrain config mismatch: ${key}`);
  }
  const time = execution.time.snapshot();
  for (const key of Object.keys(config.time) as (keyof SimConfig['time'])[]) {
    if (time.config[key] !== config.time[key]) invalid(`clock config mismatch: ${key}`);
  }
  if (ledgers.lastAdvancedDay !== execution.time.day) invalid('ledger day does not match clock');
  const counters = ids.snapshot();
  const allocations: [IdKind, { id: number }[]][] = [
    ['person', roster.people], ['household', roster.households],
    ['resourceNode', objects.nodes], ['building', objects.buildings], ['tree', objects.trees],
    ['itemPile', objects.piles], ['corpse', objects.corpses], ['animal', objects.animals],
    ['inscription', objects.inscriptions],
  ];
  for (const [kind, entities] of allocations) {
    for (const entity of entities) if (entity.id < 1 || entity.id >= counters.next[kind]) invalid(`allocator does not cover ${kind} ${entity.id}`);
  }
  const bands = new Set(counters.groups.band.occupied);
  for (const band of roster.bands) if (!bands.has(band.id)) invalid(`unreserved band ${band.id}`);
  for (const building of objects.buildings) if (!roster.bandsById.has(building.ownerBandId)) invalid('building owner band is not retained');
  const herds = new Set(counters.groups.herd.occupied);
  for (const animal of objects.animals) if (!herds.has(animal.herdId)) invalid(`unreserved herd ${animal.herdId}`);
  for (const herdId of ledgers.wildlifeOwed.keys()) if (!herds.has(herdId)) invalid(`unreserved historical herd ${herdId}`);
  const eventIds = [...ledgers.feudEvents, ...ledgers.socialRecent.map(event => event.id),
    ...objects.corpses.flatMap(corpse => corpse.foundEventId === null ? [] : [corpse.foundEventId]),
    ...roster.people.flatMap(person => person.memory.all().map(entry => entry.eventId))];
  for (const eventId of eventIds) {
    if (!Number.isSafeInteger(eventId) || eventId < 1 || eventId >= counters.next.socialEvent) invalid('allocator does not cover social event');
  }
  for (const [, entities] of allocations.slice(2)) {
    for (const entity of entities) {
      const positioned = entity as { id: number; x: number; y: number };
      if (!Number.isFinite(positioned.x) || !Number.isFinite(positioned.y) ||
          positioned.x < 0 || positioned.y < 0 || positioned.x >= world.width || positioned.y >= world.height) invalid('world object outside terrain');
    }
  }
  for (const corpse of objects.corpses) {
    if (roster.peopleById.get(corpse.person.id) !== corpse.person || corpse.person.alive) invalid('corpse must reference its canonical deceased person');
  }
  if (ledgers.normsByBand.size !== roster.bands.length || ledgers.strangerRegardByBand.size !== roster.bands.length) invalid('culture ledgers do not cover bands');
  for (const band of roster.bands) {
    const norms = ledgers.normsByBand.get(band.id);
    if (!norms || Object.keys(band.norms).some(key => norms[key as keyof typeof norms] !== band.norms[key as keyof typeof norms]) ||
        ledgers.strangerRegardByBand.get(band.id) !== band.strangerRegard) invalid('band culture disagrees with ledger');
    // Both the band and SocialSystem refer to this same mutable norms object.
    // Joining equal copies would silently break later cultural evolution.
    ledgers.normsByBand.set(band.id, band.norms);
    if ((ledgers.bandSystem.chiefByBand.find(([id]) => id === band.id)?.[1] ?? null) !== band.chiefId) invalid('chief ledger disagrees with band');
  }
  for (const [bandId, chiefId] of ledgers.bandSystem.chiefByBand) {
    if (!roster.bandsById.has(bandId) || !roster.peopleById.has(chiefId)) invalid('chief identity is not retained');
  }
}

/** Capture all components at one tick, with no mutation or authority transfer. */
export function toCheckpointRecord(sim: Simulation): CheckpointRecord {
  const tick = sim.time.tick;
  const normsByBand = (sim as unknown as { normsByBand: Map<number, unknown> }).normsByBand;
  if (sim.bands.some(band => normsByBand.get(band.id) !== band.norms)) invalid('source culture aliases disagree');
  const record: CheckpointRecord = {
    recordType: 'CheckpointRecord', version: CHECKPOINT_RECORD_VERSION, lastAdvancedTick: tick,
    config: copyConfig(sim.config), ids: sim.idSnapshot(),
    roster: toRosterRecord(sim), execution: toExecutionRecord(sim),
    terrain: toWorldTerrainRecord(sim.world), objects: toWorldObjectRecord(sim),
    ledgers: toLedgerRecord(sim),
    ...(sim.hasPendingLostGroundSweep() ? { lostGroundSweepPending: true as const } : {}),
  };
  // Validate the same cross-record contracts on writes and reads. A broken
  // source index must fail here, rather than produce a file that only fails later.
  fromCheckpointRecord(record);
  if (sim.time.tick !== tick) invalid('source tick changed during capture');
  return record;
}

/** Validate and join independent canonical objects; this cannot call step(). */
export function fromCheckpointRecord(input: unknown): CheckpointState {
  if (!object(input)) invalid('expected object');
  const pending = Object.hasOwn(input, 'lostGroundSweepPending');
  exact(input, ['recordType', 'version', 'lastAdvancedTick', 'config', 'ids', 'roster', 'execution', 'terrain', 'objects', 'ledgers',
    ...(pending ? ['lostGroundSweepPending'] : []),
  ]);
  if (input.recordType !== 'CheckpointRecord' || input.version !== CHECKPOINT_RECORD_VERSION ||
      !Number.isSafeInteger(input.lastAdvancedTick) || (input.lastAdvancedTick as number) < 0) invalid('expected CheckpointRecord v1');
  const tick = input.lastAdvancedTick as number;
  for (const key of ['roster', 'execution', 'objects', 'ledgers'] as const) {
    if (!object(input[key]) || input[key].lastAdvancedTick !== tick) invalid(`mixed capture ticks: ${key}`);
  }
  const config = copyConfig(input.config);
  const ids = IdSpace.fromSnapshot(input.ids);
  const roster = fromRosterRecord(input.roster);
  const execution = fromExecutionRecord(input.execution);
  const world = fromWorldTerrainRecord(input.terrain);
  if (pending && (input.lostGroundSweepPending !== true || world.earthVersion === 0)) invalid('lost ground sweep marker');
  // Historical v1 records did not distinguish pending from already processed
  // terrain. Treat absence as processed instead of moving saved occupants at load.
  const objects = fromWorldObjectRecord(input.objects, roster.peopleById);
  const state: CheckpointState = {
    lastAdvancedTick: tick, config, ids, roster,
    execution, world, objects, lostGroundSweepPending: pending,
    ledgers: fromLedgerRecord(input.ledgers, roster.peopleById, objects.buildingsById),
  };
  validateState(state);
  return state;
}
