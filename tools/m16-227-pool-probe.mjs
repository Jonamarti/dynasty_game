import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint,stableJson} from './checkpoint-fingerprint.ts';
const [mode,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(['clean','observed'].includes(mode));assert(output);
const scenario=SCENARIOS.band,config={...scenario.config,seed:'2'};
const sim=scenario.create?.(config)??new Simulation(config);scenario.setup?.(sim);
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const initial=canonical(),witness=[],samples=[],originalCount=telemetry.count;
if(mode==='observed')telemetry.count=function(key,n=1){
 if(key.startsWith('lab227:')){witness.push(JSON.parse(key.slice(7)));return;}
 return originalCount.call(this,key,n);
};
telemetry.reset();telemetry.enable();
try{
 samples.push({tick:sim.time.tick,hash:initial});
 for(let i=0;i<3000;i++){sim.step();if((i+1)%120===0)samples.push({tick:sim.time.tick,hash:canonical()});}
 const result={mode,initial,final:canonical(),pin:checkpointFingerprint(toCheckpointRecord(sim)),samples,
  report:telemetry.snapshot(),max:telemetry.maxSnapshot(),witness};
 writeFileSync(output,JSON.stringify(result)+'\n');
 assert.equal(result.pin,'36514af2');
 if(mode==='observed'){
  const first=witness.find(x=>x.tick===702);
  assert(first,'missing exact divergence witness');assert.equal(first.action,'wander');
  console.log(JSON.stringify(first));
 }
}finally{telemetry.count=originalCount;telemetry.disable();telemetry.reset();}
