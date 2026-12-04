/** Reproduce switchesOffFingerprints, observing without changing the engine. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint} from './checkpoint-fingerprint.ts';
import {SWITCHES_OFF_SEEDS} from './switches-off-checkpoint.ts';

const arm=process.env.TRACE_ARM!;
const scenario=SCENARIOS.band!;
const expected=JSON.parse(readFileSync('fixtures/switches-off.json','utf8')) as Record<string,string>;
function replay(seed:string){
  const config={...scenario.config,seed};
  const sim=scenario.create?.(config)??new Simulation(config);
  scenario.setup?.(sim);
  if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
  const samples:{step:number;hash:string}[]=[];
  const firstLabel:Record<string,{step:number;actor:number;action:string;tree:number|null}>={};
  const firstBelief:Record<string,{step:number;actor:number;previousAction:string|null;value:number;confidence:number;source:string}>={};
  const prior=new Map<number,{action:string;belief:string}>();
  let pickLabels=0,chopLabels=0;
  let previousKeys=new Map<number,string|null>();
  function observe(step:number){
    const keys=new Map<number,string|null>();
    for(const person of sim.people){
      if(!person.alive)continue;
      keys.set(person.id,person.yieldKey);
      if(person.yieldKey==='yield:pick'&&previousKeys.get(person.id)!=='yield:pick'){
        if(person.action==='pick')pickLabels++;
        if(person.action==='chop')chopLabels++;
        firstLabel[person.action]??={step,actor:person.id,action:person.action,tree:person.targetTreeId};
      }
      const belief=person.beliefs.get('yield:pick');
      const signature=JSON.stringify(belief??null);
      const old=prior.get(person.id);
      if(belief&&old?.belief!==signature&&step>0){
        firstBelief[belief.source]??={step,actor:person.id,previousAction:old?.action??null,
          value:belief.value,confidence:belief.confidence,source:belief.source};
      }
      prior.set(person.id,{action:person.action,belief:signature});
    }
    previousKeys=keys;
    if(step%100===0)samples.push({step,hash:checkpointFingerprint(toCheckpointRecord(sim))});
  }
  observe(0);
  for(let step=1;step<=3000;step++){sim.step();observe(step);}
  return {seed,final:samples.at(-1)!.hash,samples,firstLabel,firstBelief,pickLabels,chopLabels};
}
const rows=SWITCHES_OFF_SEEDS.map(seed=>{
  const first=replay(seed), second=replay(seed);
  assert.deepEqual(first,second,'same revision/seed/runtime did not replay');
  if(arm==='control')assert.equal(first.final,expected[seed],'historical control mismatch');
  console.log('FRUIT_REPLAY '+JSON.stringify({arm,...first,samples:undefined,reproducible:true}));
  return first;
});
writeFileSync('fruit-replay.json',JSON.stringify({arm,node:process.versions.node,v8:process.versions.v8,rows},null,2)+'\n');
