import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
for(const seed of ['1','2','3']){
 const sim=new Simulation({seed});
 if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
 for(let tick=0;tick<3000;tick++)sim.step();
 console.log('OFF_HASH '+seed+' '+createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex'));
}
