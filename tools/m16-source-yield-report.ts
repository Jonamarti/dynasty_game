/** Experimental gross nominal production versus carried yield. Not a game fix. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {SCENARIOS, runScenario, markMatrixRun} from './simcheck.ts';
import {selectScenarios} from './scenario-selection.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint} from './checkpoint-fingerprint.ts';
import {SWITCHES_OFF_SEEDS} from './switches-off-checkpoint.ts';

const arm=process.env.TRACE_ARM!;
const scenario=SCENARIOS.band!;
const expected:Record<string,string>={'1':'df366c09','2':'d3529211','3':'302c5244'};
function replay(seed:string){
  const config={...scenario.config,seed};
  const sim=scenario.create?.(config)??new Simulation(config);
  scenario.setup?.(sim);
  if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
  let firstOwn:{actor:number;step:number;value:number}|null=null;
  for(let step=1;step<=3000;step++){
    sim.step();
    if(firstOwn===null)for(const p of sim.people){
      if(!p.alive)continue;
      const b=p.beliefs.get('yield:pick');
      if(b?.source==='own'){firstOwn={actor:p.id,step,value:b.value};break;}
    }
  }
  return {seed,hash:checkpointFingerprint(toCheckpointRecord(sim)),firstOwn};
}
const replays=SWITCHES_OFF_SEEDS.map(seed=>{
  const a=replay(seed),b=replay(seed);
  assert.deepEqual(a,b,'same seed/revision did not reproduce');
  if(arm==='carried')assert.equal(a.hash,expected[seed]);
  console.log('SOURCE_YIELD_REPLAY '+JSON.stringify({arm,...a,reproducible:true}));
  return a;
});
// Historical shard prefix reproduced exactly as in the other M16 pilots.
markMatrixRun();
const scenarios=selectScenarios(Object.values(SCENARIOS),undefined,true).filter((_,i)=>i%4===0);
assert(scenarios.some(s=>s.name==='millers'));
for(const scenario of scenarios){
  console.log('TRACE_SCENARIO '+scenario.name);
  const r=runScenario(scenario);
  if(scenario.name!=='millers')continue;
  const {wallClockMs,stepsPerSecond,...rest}=r;
  writeFileSync('source-yield.json',JSON.stringify({arm,node:process.versions.node,v8:process.versions.v8,
    replays,report:rest,performance:{wallClockMs,stepsPerSecond}},null,2)+'\n');
  break;
}
