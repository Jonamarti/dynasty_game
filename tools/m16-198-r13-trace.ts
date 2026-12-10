/** #198: read-only A/B trace of the exact R13 band fixture.
 * No baseline write, score override, forced action or engine mutation.
 * Coarse trajectory + fine first divergent sampled window + real decisions.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain,type BrainContext} from '../src/sim/ai/Brain.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {canTake,itemCapacityFor} from '../src/sim/core/Carry.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint,stableJson} from './checkpoint-fingerprint.ts';
import {SWITCHES_OFF_SEEDS} from './switches-off-checkpoint.ts';
import {SCENARIOS} from './simcheck.ts';

const STEP=25,END=3000;
type Seed=typeof SWITCHES_OFF_SEEDS[number];
type Sample={step:number;tick:number;hash:string};
type Offer={step:number;tick:number;actor:number;player:boolean;order:unknown;
 target:{id:number;item:string;amount:number;held:number;cap:number|null;canTakeOne:boolean|null}|null;
 gather:number;scores:{id:string;score:number}[]};
type Decision={step:number;tick:number;actor:number;chosen:string|null;action:string;
 node:number|null;building:number|null;tree:number|null;item:string|null;count:number|null;
 x:number|null;y:number|null;recipe:string|null;offer:Offer|null};
type Trial={seed:Seed;samples:Sample[];final:string;offers:Offer[];decisions:Decision[]};
type Coarse={seed:Seed;samples:Sample[];final:string;offers:Offer[];decisions:Decision[];parity:true};
type Range={seed:Seed;from:number;to:number;controlFrom:string;controlTo:string;candidateFrom:string;candidateTo:string};
type Fine={seed:Seed;samples:Sample[]};
function save(path:string,value:unknown){writeFileSync(path,JSON.stringify(value)+'\n');}
function load<T>(path:string):T{return JSON.parse(readFileSync(path,'utf8')) as T;}
function make(seed:Seed){
 const scenario=SCENARIOS.band!;
 const config={...scenario.config,seed};
 const sim=scenario.create?.(config)??new Simulation(config);
 scenario.setup?.(sim);
 if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
 return sim;
}
function sample(sim:Simulation,step:number):Sample{
 return {step,tick:sim.time.tick,hash:createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex')};
}
function run(seed:Seed,observe:boolean):Trial{
 const sim=make(seed),brain=(sim as unknown as {brain:Brain}).brain;
 const score=brain.score.bind(brain),think=brain.think.bind(brain);
 const offers:Offer[]=[],decisions:Decision[]=[],samples:Sample[]=[sample(sim,0)];
 let step=0;
 if(observe){
  brain.score=function(p,ctx,onResearch){
   const r=score(p,ctx,onResearch),n=r.found.matNode;
   offers.push({step,tick:ctx.time.tick,actor:p.id,player:p.isPlayer,order:structuredClone(p.order),
    target:n?{id:n.id,item:n.itemId,amount:n.amount,held:p.inventory.count(n.itemId),
     cap:ctx.carry?itemCapacityFor(p,ctx.carry,n.itemId):null,
     canTakeOne:ctx.carry?canTake(p,ctx.carry,n.itemId,1):null}:null,
    gather:r.scores.find(row=>row.id==='gather')?.score??0,
    scores:r.scores.map(row=>({id:row.id,score:row.score}))});
   return r;
  };
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const i=offers.length,chosen=think(p,ctx,allowed),o=offers[i]??null;
   assert(o&&o.actor===p.id&&o.step===step,'Real think must have a matching score');
   decisions.push({step,tick:ctx.time.tick,actor:p.id,chosen,action:p.action,
    node:p.targetNodeId,building:p.targetBuildingId,tree:p.targetTreeId,item:p.targetItemId,
    count:p.targetItemCount,x:p.targetX,y:p.targetY,recipe:p.targetRecipe,offer:o});
   return chosen;
  };
 }
 try{
  for(step=1;step<=END;step++){
   sim.step();
   if(step%STEP===0)samples.push(sample(sim,step));
  }
  return {seed,samples,final:checkpointFingerprint(toCheckpointRecord(sim)),offers,decisions};
 }finally{brain.score=score;brain.think=think;}
}
function coarse(out:string){
 const rows:Coarse[]=[];
 for(const seed of SWITCHES_OFF_SEEDS){
  const clean=run(seed,false),observed=run(seed,true);
  assert.deepEqual(observed.samples,clean.samples,'Observer changed sampled checkpoints '+seed);
  assert.equal(observed.final,clean.final,'Observer changed R13 fingerprint '+seed);
  assert(observed.decisions.length>0&&observed.offers.length>0,'Missing real decisions '+seed);
  rows.push({...observed,parity:true});
  console.log(JSON.stringify({seed,final:observed.final,samples:observed.samples.length,
   offers:observed.offers.length,decisions:observed.decisions.length,parity:true}));
 }
 save(out,rows);
}
function getRows(path:string){
 const rows=load<Coarse[]>(path);
 assert.deepEqual(rows.map(r=>r.seed),[...SWITCHES_OFF_SEEDS]);
 for(const r of rows){
  assert(r.parity);assert.equal(r.samples.length,END/STEP+1);
  assert(r.samples.every((s,i)=>s.step===i*STEP));
 }
 return rows;
}
function firstDiff<T>(a:T[],b:T[],project:(r:T)=>unknown){
 for(let i=0;i<Math.max(a.length,b.length);i++){
  if(i>=a.length||i>=b.length||stableJson(project(a[i]!))!==stableJson(project(b[i]!)))
   return {index:i,control:a[i]??null,candidate:b[i]??null};
 }
 return null;
}
function compareCoarse(aPath:string,bPath:string,out:string){
 const a=getRows(aPath),b=getRows(bPath);
 const pinned=load<Record<string,string>>('fixtures/switches-off.json');
 assert.deepEqual(Object.fromEntries(a.map(r=>[r.seed,r.final])),pinned,'Control must match unmodified R13 reference');
 const ranges:Range[]=[];
 const details=a.map((r,i)=>{
  const c=b[i]!;
  assert.equal(r.samples[0]!.hash,c.samples[0]!.hash,'Different initial state '+r.seed);
  const j=r.samples.findIndex((s,k)=>s.hash!==c.samples[k]!.hash);
  if(j>=1)ranges.push({seed:r.seed,from:r.samples[j-1]!.step,to:r.samples[j]!.step,
   controlFrom:r.samples[j-1]!.hash,controlTo:r.samples[j]!.hash,
   candidateFrom:c.samples[j-1]!.hash,candidateTo:c.samples[j]!.hash});
  if(r.final!==c.final)assert(j>=1,'Different final fingerprint but no sampled divergence '+r.seed);
  const firstOffer=firstDiff(r.offers,c.offers,x=>({step:x.step,actor:x.actor,target:x.target,gather:x.gather,scores:x.scores}));
  const chosenKey=(x:Decision)=>({step:x.step,actor:x.actor,chosen:x.chosen,action:x.action,node:x.node,
   building:x.building,tree:x.tree,item:x.item,count:x.count,x:x.x,y:x.y,recipe:x.recipe});
  const firstDecision=firstDiff(r.decisions,c.decisions,chosenKey);
  const blocked=(x:Decision)=>x.chosen==='gather'&&x.offer?.target?.canTakeOne===false&&
   ['flint','sticks'].includes(x.offer.target.item);
  return {seed:r.seed,controlFingerprint:r.final,candidateFingerprint:c.final,
   firstSample:j>=1?r.samples[j]!.step:null,firstOffer,firstDecision,
   cappedGenericGather:{control:r.decisions.filter(blocked).length,candidate:c.decisions.filter(blocked).length}};
 });
 save(out,{ranges,details});
 console.log(JSON.stringify({ranges,details},null,2));
}
function fine(planPath:string,out:string,arm:string){
 assert(arm==='control'||arm==='candidate');
 const {ranges}=load<{ranges:Range[]}>(planPath);
 const rows:Fine[]=[];
 for(const r of ranges){
  const sim=make(r.seed),samples:Sample[]=[];
  for(let step=0;step<=r.to;step++){
   if(step>=r.from)samples.push(sample(sim,step));
   if(step<r.to)sim.step();
  }
  const start: string=arm==='control'?r.controlFrom:r.candidateFrom;
  const end: string=arm==='control'?r.controlTo:r.candidateTo;
  assert.equal(samples[0]!.hash,start,'Fine start must replay exactly');
  assert.equal(samples.at(-1)!.hash,end,'Fine end must replay exactly');
  rows.push({seed:r.seed,samples});
 }
 save(out,rows);
}
function compareFine(planPath:string,aPath:string,bPath:string,out:string){
 const plan=load<{ranges:Range[];details:unknown[]}>(planPath);
 const a=load<Fine[]>(aPath),b=load<Fine[]>(bPath);
 assert.deepEqual(a.map(r=>r.seed),plan.ranges.map(r=>r.seed));
 assert.deepEqual(b.map(r=>r.seed),a.map(r=>r.seed));
 const first=a.map((r,i)=>{
  const c=b[i]!,range=plan.ranges[i]!;
  assert.equal(r.samples.length,range.to-range.from+1);
  assert.deepEqual(r.samples.map(s=>s.step),c.samples.map(s=>s.step));
  const k=r.samples.findIndex((s,j)=>s.hash!==c.samples[j]!.hash);
  assert(k>0,'Expected a divergent checkpoint after matched boundary '+r.seed);
  return {seed:r.seed,window:[range.from,range.to],lastEqual:r.samples[k-1],control:r.samples[k],candidate:c.samples[k]};
 });
 const result={...plan,firstDifferentCheckpointInSampledWindow:first,
  limitation:'Fine scan is exact inside the first sampled divergent window; transient earlier state divergences that reconverged between samples are not excluded. Score and chosen-route traces cover every observed normal think from step 1. No causal inference from final fingerprints alone.'};
 save(out,result);
 console.log(JSON.stringify(result,null,2));
}
const [mode,a,b,c,d]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='coarse'&&a)coarse(a);
else if(mode==='compare-coarse'&&a&&b&&c)compareCoarse(a,b,c);
else if(mode==='fine'&&a&&b&&c)fine(a,b,c);
else if(mode==='compare-fine'&&a&&b&&c&&d)compareFine(a,b,c,d);
else throw Error('Expected coarse, compare-coarse, fine, or compare-fine arguments');
