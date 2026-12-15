/** #49/#91/#216: restore the same actual pre-loop state, not four unrelated worlds.
 * Test-only experiment across source overlays with unchanged checkpoint schema.
 * This is not a commitment to cross-alpha save compatibility. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {coversShelter} from '../src/sim/ai/Occupancy.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {SCENARIOS,runScenario,markMatrixRun} from './simcheck.ts';
import {stableJson,checkpointFingerprint} from './checkpoint-fingerprint.ts';

const args=process.argv.slice(2).filter(x=>x!=='--');
const [mode,source,out]=args;
assert(mode&&source);
const start=7290,end=7370,id=12,roofId=4;
function view(sim:Simulation){
 const p=sim.people.find(p=>p.id===id);
 const roof=sim.buildings.find(b=>b.id===roofId);
 assert(p&&roof);
 return {tick:sim.time.tick,alive:p.alive,action:p.action,building:p.targetBuildingId,
  x:p.x,y:p.y,hunger:p.needs.hunger,thirst:p.needs.thirst,cold:p.needs.cold,
  fatigue:p.needs.fatigue,health:p.health,cover:coversShelter(roof,p),contains:roof.contains(p.x,p.y)};
}
type Row=ReturnType<typeof view>&{choices:{action:string|null;building:number|null}[];
 executions:{action:string;after:string;thirstBefore:number;thirstAfter:number;x:number;y:number;afterX:number;afterY:number}[]};
function observe(run:()=>void,atStart?:(sim:Simulation)=>void){
 const rows:Row[]=[];
 let choices:Row['choices']=[],executions:Row['executions']=[];
 const step=Simulation.prototype.step,think=Brain.prototype.think,execute=ActionSystem.prototype.execute;
 Simulation.prototype.step=function(){
  choices=[];executions=[];
  step.call(this);
  if(this.time.tick===start)atStart?.(this);
  if(this.time.tick>start&&this.time.tick<=end)rows.push({...view(this),choices,executions});
 };
 Brain.prototype.think=function(p,ctx,allowed){
  const chosen=think.call(this,p,ctx,allowed);
  if(p.id===id&&ctx.time.tick>start&&ctx.time.tick<=end)choices.push({action:chosen,building:p.targetBuildingId});
  return chosen;
 };
 ActionSystem.prototype.execute=function(p,ctx){
  if(p.id!==id||ctx.tick<=start||ctx.tick>end)return execute.call(this,p,ctx);
  const action=p.action,thirstBefore=p.needs.thirst,x=p.x,y=p.y;
  execute.call(this,p,ctx);
  executions.push({action,after:p.action,thirstBefore,thirstAfter:p.needs.thirst,x,y,afterX:p.x,afterY:p.y});
 };
 try{run();}finally{Simulation.prototype.step=step;Brain.prototype.think=think;ActionSystem.prototype.execute=execute;}
 assert.equal(rows.length,end-start);
 return rows;
}
if(mode==='capture'){
 let checkpoint:ReturnType<typeof toCheckpointRecord>|undefined;
 let initial:ReturnType<typeof view>|undefined;
 const scenario=SCENARIOS.culture!;
 assert.equal(scenario.config.seed,'ochre');assert.equal(scenario.steps,9000);assert(!scenario.world);
 markMatrixRun();
 const live=observe(()=>{runScenario(scenario,end)},sim=>{
  initial=view(sim);checkpoint=toCheckpointRecord(sim);
 });
 assert(checkpoint&&initial);
 // Guard against accidentally capturing a different history or opportunity.
 assert(initial.contains&&!initial.cover&&initial.alive);
 assert.equal(initial.x,24.286034034084743);assert.equal(initial.y,33.608292871560785);
 for(const row of live.slice(0,12)){
  assert(row.choices.some(c=>c.action==='shelter'&&c.building===roofId));
  assert(row.executions.some(e=>e.action==='shelter'&&e.after==='idle'&&e.x===e.afterX&&e.y===e.afterY));
  assert(!row.cover);
 }
 writeFileSync(source,JSON.stringify({checkpoint,initial,live})+'\n');
 console.log(JSON.stringify({mode,start,end,initial,checkpoint:checkpointFingerprint(checkpoint),first:live[0],last:live.at(-1)}));
}else{
 assert(['control','entry','intake','both'].includes(mode));assert(out);
 const input=JSON.parse(readFileSync(source,'utf8')) as {checkpoint:unknown;initial:ReturnType<typeof view>;live:Row[]};
 function replay(){
  telemetry.reset();telemetry.enable();
  const sim=Simulation.fromCheckpointRecord(input.checkpoint);
  assert.equal(stableJson(view(sim)),stableJson(input.initial),'identical supplied initial state');
  try{
   const trace=observe(()=>{for(let i=start;i<end;i++)sim.step();});
   return {trace,final:checkpointFingerprint(toCheckpointRecord(sim)),counters:{
    filtered:telemetry.get('futile_local_shelter_filtered'),sheltering:telemetry.get('sheltering')}};
  }finally{telemetry.disable();telemetry.reset();}
 }
 const a=replay(),b=replay();
 assert.equal(stableJson(a),stableJson(b),'same-arm replay parity');
 if(mode==='control')assert.equal(stableJson(a.trace),stableJson(input.live),'restored control must match uninterrupted live trace');
 const first=a.trace[0]!,last=a.trace.at(-1)!;
 const summary={arm:mode,parity:true,controlLiveParity:mode==='control'?true:null,first,last,
  shelterChoices:a.trace.flatMap(t=>t.choices).filter(c=>c.action==='shelter').length,
  idleShelterExecutions:a.trace.flatMap(t=>t.executions).filter(e=>e.action==='shelter'&&e.after==='idle').length,
  unmovedShelterExecutions:a.trace.flatMap(t=>t.executions).filter(e=>e.action==='shelter'&&e.x===e.afterX&&e.y===e.afterY).length,
  coverTicks:a.trace.filter(t=>t.cover).length,firstCover:a.trace.find(t=>t.cover)?.tick??null,
  drinkChoices:a.trace.flatMap(t=>t.choices).filter(c=>c.action==='drink').length,
  actualDrinkRelief:a.trace.flatMap(t=>t.executions).filter(e=>e.action==='drink'&&e.thirstAfter<e.thirstBefore).length,
  minThirst:Math.min(...a.trace.map(t=>t.thirst)),deltaCold:last.cold-input.initial.cold,
  deltaThirst:last.thirst-input.initial.thirst,counters:a.counters,final:a.final};
 writeFileSync(out,JSON.stringify({summary,...a},null,2)+'\n');
 console.log(JSON.stringify(summary));
}
