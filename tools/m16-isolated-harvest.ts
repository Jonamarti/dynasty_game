/** #182: independently exercise harvesting a prepared crop.
 * All preparation precedes the measured interval; no orders or score edits. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prepareFarmScene,type SowingSeed} from './m16-isolated-sowing.ts';
import {REAP_TICKS} from '../src/sim/entities/Field.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import type {ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

import type {TrialMode} from './m16-isolated-sowing.ts';
export const HARVEST_VARIANTS=['ripe','unripe','ripe-no-knowledge'] as const;
export type HarvestVariant=typeof HARVEST_VARIANTS[number];
export function runHarvestTrial(seed:SowingSeed,variant:HarvestVariant,mode:TrialMode){
 assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
const {sim,plot,farmer,partner,internals}=prepareFarmScene(seed as SowingSeed,
 variant==='ripe-no-knowledge'?'no-knowledge':'no-seed');
for(const p of [farmer,partner]){
 for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
 assert(p.carryCapacity>0);
}
// Prepare a planted crop, not an observed sowing or seasonal growth. The
// direct action tests already use this boundary; a whole-season trial follows.
const crop=plot.crop!;
crop.sow(sim.time.day);
if(variant!=='unripe'){
 crop.growth=1;crop.stage='ripe';crop.ripeDay=sim.time.day;
}
assert.equal(crop.isRipe,variant!=='unripe');
assert(!sim.soilReport(plot).spent);
const grain=()=>{
 const packs=sim.livingPeople().reduce((sum,p)=>sum+p.inventory.count('grain'),0);
 const ground=sim.piles.reduce((sum,p)=>sum+p.contents.count('grain'),0);
 const stores=sim.buildings.reduce((sum,b)=>sum+b.store.count('grain'),0);
 return {packs,ground,stores,total:packs+ground+stores};
};
assert.equal(grain().total,0);
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,crop:{...crop},soil:sim.soilReport(plot),
 grain:grain(),people:sim.livingPeople().map(p=>({id:p.id,action:p.action,order:p.order,
  grain:p.inventory.count('grain'),capacity:p.carryCapacity,knownFarming:p.knownTech.has('farming'),
  needs:{...p.needs},health:p.health}))});
const initial=canonical(),before=snapshot();
const {brain,actionSystem}=internals;
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
const previousScores=new Map(lastScores);
let choiceCount=0,reapChoices=0;
const effects:{tick:number;actor:number;action:Person['action'];order:Person['order'];target:Person['targetBuildingId'];
 workBefore:number;yielded:number;room:number;carried:number;ground:number;total:number;nutrientBefore:number;nutrientAfter:number}[]=[];
const choices:unknown[]=[];
const histogram:Record<string,number>={};
if(mode==='observed'){
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const order=p.order,chosen=think(p,ctx,allowed);
  choiceCount++;histogram[chosen??'none']=(histogram[chosen??'none']??0)+1;
  if(chosen==='reap'&&p.targetBuildingId===plot.id&&!allowed&&order===null)reapChoices++;
  if(choices.length<256||chosen==='reap')choices.push({tick:ctx.time.tick,id:p.id,chosen,order,
    allowed:allowed?[...allowed]:null,target:p.targetBuildingId,scores:structuredClone(lastScores.get(p.id)??[])});
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  const action=p.action,target=p.targetBuildingId,order=p.order,harvests=crop.harvests;
  if(action!=='reap'||target!==plot.id){execute(p,ctx);return;}
  const beforeGrain=grain(),held=p.inventory.count('grain'),room=Math.max(0,p.carryCapacity-p.inventory.total),
    workBefore=p.workedTicks,nutrientBefore=sim.soilReport(plot).nutrient;
  execute(p,ctx);
  if(crop.harvests>harvests){
   const afterGrain=grain();
   effects.push({tick:ctx.tick,actor:p.id,action,order,target,workBefore,
    yielded:crop.lastYield,room,carried:p.inventory.count('grain')-held,
    ground:afterGrain.ground-beforeGrain.ground,total:afterGrain.total-beforeGrain.total,
    nutrientBefore,nutrientAfter:sim.soilReport(plot).nutrient});
  }
 };
}
telemetry.reset();telemetry.enable();
const limit=REAP_TICKS*4;
try{
 for(let i=0;i<limit&&crop.harvests===0;i++)sim.step();
 const after=snapshot(),final=canonical(),counts=telemetry.snapshot();
 const result={seed,variant,mode,initial,final,before,after,limit,choiceCount,reapChoices,effects,
  choices,histogram,telemetry:counts,
  limitations:'Prepared crop, no seed supplied, unrelated needs neutralized; not a season-long growth, building or storage assay.'};
 return result;
}finally{
 brain.think=think;actionSystem.execute=execute;
 telemetry.disable();telemetry.reset();
 lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
}
}
