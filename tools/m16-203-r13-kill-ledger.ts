/** #203: trace the physical meat overflow witness in unchanged R13 seeds.
 * No forced action, telemetry toggle, RNG or reference update. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint,stableJson} from './checkpoint-fingerprint.ts';
import {SWITCHES_OFF_SEEDS} from './switches-off-checkpoint.ts';
import {SCENARIOS} from './simcheck.ts';

const STEP=25,END=3000;
type Seed=typeof SWITCHES_OFF_SEEDS[number];
type Sample={step:number;tick:number;hash:string};
type Kill={step:number;tick:number;actor:number;order:string|null;animal:number;species:string;
 x:number;y:number;healthBefore:number;packBefore:[string,number][];yielded:number;
 carried:number;ground:number;unrepresented:number;indexed:boolean};
type Trial={seed:Seed;samples:Sample[];final:string;kills:Kill[]};
type Coarse=Trial&{parity:true};
type Range={seed:Seed;from:number;to:number;controlFrom:string;controlTo:string;candidateFrom:string;candidateTo:string;witness:{control:Kill;candidate:Kill}};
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
 const sim=make(seed),system=(sim as unknown as {actionSystem:ActionSystem}).actionSystem;
 const execute=system.execute.bind(system);
 const kills:Kill[]=[],samples:Sample[]=[sample(sim,0)];
 let step=0;
 const groundMeat=()=>sim.piles.reduce((n,pile)=>n+pile.contents.count('meat'),0);
 if(observe){
  system.execute=function(p:Person,ctx:ActionContext){
   const prey=p.action==='hunt'&&p.targetAnimalId!==null?sim.animalsById.get(p.targetAnimalId):undefined;
   if(!prey||!prey.alive){execute(p,ctx);return;}
   const order=p.order,healthBefore=prey.health,x=prey.x,y=prey.y,
    packBefore=p.inventory.entries(),held=p.inventory.count('meat'),groundBefore=groundMeat();
   execute(p,ctx);
   if(!prey.alive){
    const yielded=Math.max(1,Math.round(prey.def.meat*p.skillFactor('hunt')));
    const carried=p.inventory.count('meat')-held,ground=groundMeat()-groundBefore;
    kills.push({step,tick:ctx.tick,actor:p.id,order,animal:prey.id,species:prey.species,
     x,y,healthBefore,packBefore,yielded,carried,ground,unrepresented:yielded-carried-ground,
     indexed:sim.animalsById.has(prey.id)});
   }
  };
 }
 try{
  for(step=1;step<=END;step++){
   sim.step();
   if(step%STEP===0)samples.push(sample(sim,step));
  }
  return {seed,samples,final:checkpointFingerprint(toCheckpointRecord(sim)),kills};
 }finally{system.execute=execute;}
}
function coarse(out:string){
 const rows:Coarse[]=[];
 for(const seed of SWITCHES_OFF_SEEDS){
  const clean=run(seed,false),observed=run(seed,true);
  assert.deepEqual(observed.samples,clean.samples,'Observer changed sampled checkpoints '+seed);
  assert.equal(observed.final,clean.final,'Observer changed R13 fingerprint '+seed);
  assert(observed.kills.length>0,'Missing real kill transactions '+seed);
  rows.push({...observed,parity:true});
  console.log(JSON.stringify({seed,final:observed.final,kills:observed.kills.length,parity:true}));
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
function compareCoarse(aPath:string,bPath:string,out:string){
 const a=getRows(aPath),b=getRows(bPath);
 const pinned=load<Record<string,string>>('fixtures/switches-off.json');
 assert.deepEqual(Object.fromEntries(a.map(r=>[r.seed,r.final])),pinned,'Control must match unmodified R13 reference');
 const ranges:Range[]=[];
 const details=a.map((r,i)=>{
  const c=b[i]!;
  assert.equal(r.samples[0]!.hash,c.samples[0]!.hash,'Different initial state '+r.seed);
  const j=r.samples.findIndex((s,k)=>s.hash!==c.samples[k]!.hash);
  assert(j>=1,'Expected observed R13 divergence '+r.seed);
  const k=r.kills.findIndex((kill,index)=>stableJson(kill)!==stableJson(c.kills[index]));
  assert(k>=0&&c.kills[k],'Missing matched first kill difference '+r.seed);
  const old=r.kills[k]!,next=c.kills[k]!;
  const physicalInputs=(kill:Kill)=>{
   const {ground,unrepresented,...inputs}=kill;void ground;void unrepresented;return inputs;
  };
  assert.deepEqual(physicalInputs(old),physicalInputs(next),'First differing harvest must have matched physical inputs');
  assert(old.unrepresented>0&&next.unrepresented===0,'Expected overflow conservation witness');
  assert.equal(next.ground-old.ground,old.unrepresented);
  assert(!old.indexed&&!next.indexed);
  assert(old.step>r.samples[j-1]!.step&&old.step<=r.samples[j]!.step,'First kill difference outside first sampled divergence');
  const witness={control:old,candidate:next};
  ranges.push({seed:r.seed,from:r.samples[j-1]!.step,to:r.samples[j]!.step,
   controlFrom:r.samples[j-1]!.hash,controlTo:r.samples[j]!.hash,
   candidateFrom:c.samples[j-1]!.hash,candidateTo:c.samples[j]!.hash,witness});
  return {seed:r.seed,controlFingerprint:r.final,candidateFingerprint:c.final,firstSample:r.samples[j]!.step,
   firstDifferentKillIndex:k,witness,controlKills:r.kills.length,candidateKills:c.kills.length};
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
  assert(k>0,'Expected divergent checkpoint after matched boundary '+r.seed);
  assert.equal(r.samples[k]!.step,range.witness.control.step,'First exact sampled-window divergence must coincide with harvest');
  return {seed:r.seed,window:[range.from,range.to],lastEqual:r.samples[k-1],control:r.samples[k],candidate:c.samples[k],witness:range.witness};
 });
 const result={...plan,firstDifferentCheckpointInSampledWindow:first,
  limitation:'Every tick of the first divergent sampled window is scanned. Earlier transient divergence/reconvergence between coarse samples is not excluded; this demonstrates the matched physical transaction, not downstream social causality.'};
 save(out,result);
 console.log(JSON.stringify(result,null,2));
}
const [mode,a,b,c,d]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='coarse'&&a)coarse(a);
else if(mode==='compare-coarse'&&a&&b&&c)compareCoarse(a,b,c);
else if(mode==='fine'&&a&&b&&c)fine(a,b,c);
else if(mode==='compare-fine'&&a&&b&&c&&d)compareFine(a,b,c,d);
else throw Error('Expected coarse, compare-coarse, fine, or compare-fine arguments');
