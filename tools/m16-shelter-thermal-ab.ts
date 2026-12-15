/** Exact master-only diagnostic for the three remaining strict matrix rows.
 * Observe the real thermal update and conception call, not invented outcomes.
 * Do not change decisions, thresholds, RNG, configuration or active checks. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {NeedsSystem} from '../src/sim/systems/NeedsSystem.ts';
import {LifeSystem,type LifeContext,isUnderRoof} from '../src/sim/systems/LifeSystem.ts';
import {coversShelter,hasRoomFor} from '../src/sim/ai/Occupancy.ts';
import {warmthFrom} from '../src/sim/knowledge/Tech.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import type {SpatialHash} from '../src/sim/core/SpatialHash.ts';
import {SCENARIOS,runScenario,markMatrixRun,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const [name,path]=process.argv.slice(2).filter(x=>x!=='--');
assert(name==='millers'||name==='generations');
assert(path);
const scenario=SCENARIOS[name]!;
assert.equal(scenario.steps,name==='millers'?36000:144000);
assert.equal(scenario.config.seed,name==='millers'?'quern':'generations');
assert(!scenario.world);
function canonical(r:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=r;
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
markMatrixRun();
const clean=canonical(runScenario(scenario));

type ShelterMethod={shelterAt(p:Person,buildings:Building[],peopleHash?:SpatialHash<Person>):number};
const needsPrivate=NeedsSystem.prototype as unknown as ShelterMethod;
const shelterAt=needsPrivate.shelterAt;
const update=NeedsSystem.prototype.update;
const step=Simulation.prototype.step;
type ShareMethod={shareTheHearth():void;roofTonight:ReadonlyMap<number,number>};
const simPrivate=Simulation.prototype as unknown as ShareMethod;
const share=simPrivate.shareTheHearth;
type ConceiveMethod={tryConceive(mother:Person,ctx:LifeContext):void};
const lifePrivate=LifeSystem.prototype as unknown as ConceiveMethod;
const conceive=lifePrivate.tryConceive;
type Thermal={ticks:number;beforeSum:number;afterSum:number;deltaSum:number;warming:number;cooling:number;unchanged:number;over80:number;at100:number;hungerExit:number;thirstExit:number};
const thermal:Record<string,Thermal>={};
const frameType=(p:Person,quality:number)=>({
 before:p.needs.cold,quality,carried:warmthFrom(p),wet:(p.wet??0)>0,
 hunger:p.needs.hunger,thirst:p.needs.thirst,action:p.action,
});
let frame:Map<number,ReturnType<typeof frameType>>|null=null;
const coldDays:unknown[]=[];
let shelterCallsWithoutWarmth=0;
const targetGeometry:Record<string,number>={};
const shelterKinds:Record<string,number>={};
type Legacy={action:string;roof:number|null};
let oldNight=new Map<number,Legacy>();
let sampledNight=new Map<number,{action:string;roof:number|null;type:string|null;inside:boolean;admitted:boolean;awakeOutsiders:number[]}>();
let sampleTick=-1;
const conceptions:unknown[]=[];
let actualConceptions=0,invalidShared=0,invalidPhysical=0,legacyRejected=0;
if(name==='millers'){
 needsPrivate.shelterAt=function(p,buildings,peopleHash){
  const quality=shelterAt.call(this,p,buildings,peopleHash);
  if(frame){
   frame.set(p.id,frameType(p,quality));
   if(p.action==='shelter'){
    if(quality===0)shelterCallsWithoutWarmth++;
    // Count actual covering shelters, without assigning occupancy or changing
    // the selected target. A zero-quality refusal is still observable.
    const covering=buildings.filter(b=>b.complete&&!b.ruined&&b.def.shelter>0&&coversShelter(b,p));
    const key=covering.length===0?'no_cover':quality===0?'cover_no_warmth':'covered_and_warm';
    shelterKinds[key]=(shelterKinds[key]??0)+1;
    const target=buildings.find(b=>b.id===p.targetBuildingId);
    const geometry=!target?'missing_target':!target.complete||target.ruined?'invalid_target':isUnderRoof(target,p.x,p.y)?'under_target':target.def.interior&&target.contains(p.x,p.y)?'target_interior_footprint_outside_room':'outside_target';
    const bucket=[geometry,quality===0?'no_warmth':'warmth'].join('/');
    targetGeometry[bucket]=(targetGeometry[bucket]??0)+1;
   }
  }
  return quality;
 };
 NeedsSystem.prototype.update=function(people,time,buildings=[],buildingHash,hooks={}){
  const prior=frame,rows=new Map<number,ReturnType<typeof frameType>>();frame=rows;
  try{
   update.call(this,people,time,buildings,buildingHash,hooks);
   for(const p of people){
    const row=rows.get(p.id);if(!row)continue;
    const after=p.needs.cold,delta=after-row.before;
    const action=['shelter','sleep','rest'].includes(row.action)?row.action:'other';
    const temperature=time.temperature<-.75?'severe':time.temperature<0?'cold':'mild';
    const key=[temperature,action,'building='+row.quality,'carried='+Number(row.carried>0),'wet='+Number(row.wet)].join('/');
    const scopes=['all',...(time.tick>scenario.steps-2400?['last_2400_ticks']:[])];
    for(const scope of scopes){
     const x=thermal[scope+'/'+key]??={ticks:0,beforeSum:0,afterSum:0,deltaSum:0,warming:0,cooling:0,unchanged:0,over80:0,at100:0,hungerExit:0,thirstExit:0};
     x.ticks++;x.beforeSum+=row.before;x.afterSum+=after;x.deltaSum+=delta;
     if(delta<0)x.warming++;else if(delta>0)x.cooling++;else x.unchanged++;
     if(after>=80)x.over80++;if(after>=100)x.at100++;
     if(row.hunger>55)x.hungerExit++;if(row.thirst>45)x.thirstExit++;
    }
   }
  }finally{frame=prior;}
 };
 Simulation.prototype.step=function(){
  step.call(this);
  if(this.time.tick%this.config.time.ticksPerDay!==0)return;
  const living=this.people.filter(p=>p.alive);
  const roofs:Record<string,{buildings:number;places:number}>={};
  for(const b of this.buildings)if(b.complete&&!b.ruined&&b.def.shelter>0){
   const r=roofs[b.def.id]??={buildings:0,places:0};
   r.buildings++;r.places+=b.def.places??0;
  }
  coldDays.push({tick:this.time.tick,day:this.time.day,temperature:this.time.temperature,
   living:living.length,avgCold:living.reduce((n,p)=>n+p.needs.cold,0)/Math.max(1,living.length),
   cold80:living.filter(p=>p.needs.cold>=80).length,
   urgentHunger:living.filter(p=>p.needs.hunger>55).length,urgentThirst:living.filter(p=>p.needs.thirst>45).length,roofs});
 };
}else{
 // Reproduce the legacy observer at the exact pre-step timing, then compare
 // with the admitted roofs actually handed to the life system. Record geometry
 // and awake outsiders at the real midnight sampling point as a cross-check.
 Simulation.prototype.step=function(){
  oldNight=new Map();
  if((this.time.tick+1)%this.config.time.ticksPerDay===0){
   for(const p of this.people){
    if(!p.alive)continue;
    const roof=p.targetBuildingId===null?undefined:this.buildingsById.get(p.targetBuildingId);
    const sheltered=!!roof&&roof.complete&&roof.def.shelter>0&&roof.contains(p.x,p.y,1);
    oldNight.set(p.id,{action:p.action,roof:sheltered?roof!.id:null});
   }
  }
  step.call(this);
 };
 simPrivate.shareTheHearth=function(this:Simulation){
  share.call(this);
  const actual=(this as unknown as ShareMethod).roofTonight;
  sampleTick=this.time.tick;sampledNight=new Map();
  for(const p of this.people){
   if(!p.alive)continue;
   const id=actual.get(p.id)??null,b=id===null?undefined:this.buildingsById.get(id);
   const outsiders=b?this.peopleHash.queryRadius(b.centerX,b.centerY,Math.max(b.def.width,b.def.height))
    .filter(other=>other.alive&&other.id!==p.id&&other.id!==p.spouseId&&other.action!=='sleep'&&isUnderRoof(b,other.x,other.y)).map(other=>other.id):[];
   sampledNight.set(p.id,{action:p.action,roof:id,type:b?.def.id??null,
    inside:!!b&&b.complete&&!b.ruined&&isUnderRoof(b,p.x,p.y),
    admitted:!!b&&hasRoomFor(b,p,this.peopleHash),awakeOutsiders:outsiders});
  }
 };
 lifePrivate.tryConceive=function(mother,ctx){
  const father=mother.spouseId===null?undefined:ctx.peopleById.get(mother.spouseId);
  const was=mother.pregnant;
  const actualA=ctx.roofTonight.get(mother.id)??null,actualB=father?ctx.roofTonight.get(father.id)??null:null;
  const a=sampledNight.get(mother.id),b=father?sampledNight.get(father.id):undefined;
  const oldA=oldNight.get(mother.id),oldB=father?oldNight.get(father.id):undefined;
  conceive.call(this,mother,ctx);
  if(was||!mother.pregnant)return;
  actualConceptions++;
  const shared=actualA!==null&&actualA===actualB;
  const physical=(r:typeof a)=>!!r&&r.inside&&r.admitted&&(r.action==='sleep'||(r.action==='rest'&&r.awakeOutsiders.length===0));
  const geometricallyValid=sampleTick===ctx.tick&&shared&&a?.roof===actualA&&b?.roof===actualB&&physical(a)&&physical(b);
  const legacyValid=!!oldA&&!!oldB&&oldA.action==='sleep'&&oldB.action==='sleep'&&oldA.roof!==null&&oldA.roof===oldB.roof;
  if(!shared)invalidShared++;if(!geometricallyValid)invalidPhysical++;if(!legacyValid)legacyRejected++;
  conceptions.push({tick:ctx.tick,day:ctx.day,mother:mother.id,father:mother.pregnantBy,
   actualA,actualB,shared,geometricallyValid,legacyValid,oldA,oldB,physicalA:a,physicalB:b});
 };
}
let observed:ReturnType<typeof canonical>;
try{observed=canonical(runScenario(scenario));}
finally{
 needsPrivate.shelterAt=shelterAt;NeedsSystem.prototype.update=update;
 Simulation.prototype.step=step;simPrivate.shareTheHearth=share;lifePrivate.tryConceive=conceive;
}
assert.equal(stableJson(observed),stableJson(clean),'observer must not change canonical report');
const ids=name==='millers'?['shelter-answers-cold']:['conception-needs-a-roof','the-pregnant-are-spared'];
const checks=observed.checks.filter(c=>ids.includes(c.id));
assert.equal(checks.length,ids.length);
// Each arm retains its own actual PASS/FAIL/N/A and measurements; the
// comparison must not assume a candidate recovers the historical outcome.
const thermalRows=Object.entries(thermal).map(([key,row])=>({key,...row,
 meanBefore:row.beforeSum/row.ticks,meanAfter:row.afterSum/row.ticks,meanDelta:row.deltaSum/row.ticks
})).sort((a,b)=>b.ticks-a.ticks);
const coldSummary=thermalRows.reduce<Record<string,Thermal>>((out,r)=>{
 // Aggregate the exact same measured samples by scope and presence of warmth.
 const parts=r.key.split('/'),group=[parts[0],parts[3]==='building=0'?'no_building_warmth':'building_warmth'].join('/');
 const x=out[group]??={ticks:0,beforeSum:0,afterSum:0,deltaSum:0,warming:0,cooling:0,unchanged:0,over80:0,at100:0,hungerExit:0,thirstExit:0};
 for(const k of Object.keys(x) as (keyof Thermal)[])x[k]+=r[k];
 return out;
},{});
const result={scenario:name,parity:true,checks,last:observed.samples.at(-1),conceptions:observed.conceptions,
 pregnancy:observed.pregnancy,pregnancyStops:observed.telemetry.abandoned_too_heavy_with_child??0,
 actualConceptions,invalidShared,invalidPhysical,legacyRejected,conceptionEvents:conceptions,
 coldSummary,thermalRows,shelterCallsWithoutWarmth,shelterKinds,targetGeometry,coldDays,
 telemetry:Object.fromEntries(Object.entries(observed.telemetry).filter(([k])=>/^(conception|shelter|roof_full|cold_damage|hearth_cold|sleep_home|sleep_mood_samples)/.test(k))),
 limit:'Same-arm canonical parity; measured needs-update deltas, not causal proof that more shelter or changed fertility will fix the whole world. No change to active checks.'};
writeFileSync(path,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,thermalRows:thermalRows.slice(0,20),coldDays:coldDays.slice(-10)}));
