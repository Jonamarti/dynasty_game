import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint,stableJson} from './checkpoint-fingerprint.ts';

const [seed,variant,observe,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(['1','2','3'].includes(seed));assert(output);
assert(['control','witness','natural'].includes(variant));assert(['yes','no'].includes(observe));
const scenario=SCENARIOS.band,config={...scenario.config,seed};
const sim=scenario.create?.(config)??new Simulation(config);scenario.setup?.(sim);
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const initial=canonical(),events=[],samples=[],originalCount=telemetry.count;
if(observe==='yes') telemetry.count=function(key,n=1) {
  if(key.startsWith('lab227new:')) {events.push(JSON.parse(key.slice('lab227new:'.length)));return;}
  return originalCount.call(this,key,n);
};
telemetry.reset();telemetry.enable();
try {
  samples.push({tick:sim.time.tick,hash:initial});
  for(let i=0;i<3000;i++) {
    sim.step();
    if((i+1)%120===0 || sim.time.tick===701 || sim.time.tick===702)
      samples.push({tick:sim.time.tick,hash:canonical()});
  }
  const result={seed,variant,observe,initial,final:canonical(),
    pin:checkpointFingerprint(toCheckpointRecord(sim)),samples,
    report:telemetry.snapshot(),max:telemetry.maxSnapshot(),
    alive:sim.livingPeople().length,events};
  writeFileSync(output,JSON.stringify(result)+'\n');
  console.log(JSON.stringify({seed,variant,observe,pin:result.pin,alive:result.alive,
    decisions:events.filter(e=>e.kind==='decision').length,
    applied:events.filter(e=>e.applied).length,fresh:events.filter(e=>e.kind==='fresh').length}));
} finally {telemetry.count=originalCount;telemetry.disable();telemetry.reset();}
