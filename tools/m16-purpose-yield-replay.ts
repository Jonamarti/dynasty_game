/** Repeat 3 short seeds in the same variant, including ephemeral lab memory. */
import assert from 'node:assert/strict';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint} from './checkpoint-fingerprint.ts';
import {SWITCHES_OFF_SEEDS} from './switches-off-checkpoint.ts';
import {personalEvidenceSnapshot,PURPOSE_SPLIT} from '../src/sim/ai/ExperimentalFoodReturn.ts';
const scenario=SCENARIOS.band!;
const expected=['df366c09','d3529211','302c5244'];
function replay(seed:string){
 const config={...scenario.config,seed};
 const sim=scenario.create?.(config)??new Simulation(config);
 scenario.setup?.(sim);
 if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
 for(let i=0;i<3000;i++)sim.step();
 const memory=sim.people.map(p=>({id:p.id,evidence:personalEvidenceSnapshot(p)}));
 return {hash:checkpointFingerprint(toCheckpointRecord(sim)),memory:checkpointFingerprint(memory),
   learned:memory.filter(m=>m.evidence&&Object.keys(m.evidence.estimates).length>0).length};
}
for(const [i,seed] of SWITCHES_OFF_SEEDS.entries()){
 const a=replay(seed),b=replay(seed);
 assert.deepEqual(a,b,'variant did not repeat, including lab state');
 if(process.env.TRACE_ARM==='carried')assert.equal(a.hash,expected[i]);
 if(PURPOSE_SPLIT)assert(a.learned>0,'no experimental personal evidence');
 else assert.equal(a.learned,0);
 console.log('PURPOSE_REPLAY '+JSON.stringify({arm:process.env.TRACE_ARM,seed,...a}));
}
