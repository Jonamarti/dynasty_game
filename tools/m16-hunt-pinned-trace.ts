/** Paired diagnostic of the pinned band runtime, not a fixture generator. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson,checkpointFingerprint} from './checkpoint-fingerprint.ts';
import {SWITCHES_OFF_SEEDS} from './switches-off-checkpoint.ts';

function fresh(seed:string):Simulation{
 const scenario=SCENARIOS.band!,config={...scenario.config,seed};
 telemetry.reset();telemetry.enable();
 const sim:Simulation=scenario.create?.(config)??new Simulation(config);
 scenario.setup?.(sim);
 if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
 return sim;
}
function snapshot(sim:Simulation){
 const record=toCheckpointRecord(sim);
 return {tick:sim.time.tick,hash:createHash('sha256').update(stableJson(record)).digest('hex'),
 fingerprint:checkpointFingerprint(record),meatYield:telemetry.get('harvest_meat'),
 meatReceived:telemetry.get('compact_food_nutrition_game')/30,
 leftAtKill:telemetry.get('hunt_meat_left_at_kill'),
 groundMeat:sim.piles.reduce((n,p)=>n+p.contents.count('meat'),0),
 alive:sim.livingPeople().length};
}
const reports=[];
for(const seed of SWITCHES_OFF_SEEDS){
 const sim=fresh(seed),initial=snapshot(sim);
 let event:number|null=null;
 for(let step=1;step<=3000;step++){
  sim.step();
  if(event===null&&telemetry.get('harvest_meat')-telemetry.get('compact_food_nutrition_game')/30>1e-8)event=step;
 }
 const final=snapshot(sim);
 const replay=fresh(seed);assert.equal(snapshot(replay).hash,initial.hash,'initial replay drift');
 let before:null|ReturnType<typeof snapshot>=null,after:null|ReturnType<typeof snapshot>=null;
 for(let step=1;step<=3000;step++){
  if(event===step)before=snapshot(replay);
  replay.step();
  if(event===step)after=snapshot(replay);
 }
 assert.equal(snapshot(replay).hash,final.hash,'same-build replay drift');
 const report={seed,event,initial,before,after,final};
 reports.push(report);console.log('HUNT_TRACE '+JSON.stringify(report));
}
writeFileSync('hunt-trace.json',JSON.stringify(reports,null,2));
