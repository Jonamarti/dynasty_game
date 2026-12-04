/** Exact historical candidate replay, without changing any decision or RNG. */
import assert from 'node:assert/strict';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint} from './checkpoint-fingerprint.ts';
import {SWITCHES_OFF_SEEDS} from './switches-off-checkpoint.ts';

const expected:Record<string,string>={'1':'df366c09','2':'d3529211','3':'302c5244'};
const scenario=SCENARIOS.band!;
for(const seed of SWITCHES_OFF_SEEDS){
  console.log('FRUIT_SEED '+JSON.stringify({seed,node:process.versions.node,v8:process.versions.v8}));
  const config={...scenario.config,seed};
  const sim=scenario.create?.(config)??new Simulation(config);
  scenario.setup?.(sim);
  if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
  for(let i=0;i<3000;i++)sim.step();
  const hash=checkpointFingerprint(toCheckpointRecord(sim));
  assert.equal(hash,expected[seed],'trace changed exact candidate state');
  console.log('FRUIT_HASH '+JSON.stringify({seed,hash}));
}
