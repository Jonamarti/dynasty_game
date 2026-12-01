import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {beginBodyEnergyLab,endBodyEnergyLab,bodyEnergyLabRows} from '../src/sim/core/BodyEnergyLab.ts';
const seed=process.env.PILOT_SEED;
const bands=Number(process.env.PILOT_BANDS);
if(!seed||![1,3].includes(bands))throw new Error('invalid paired scenario');
const arms=['control','reserve-flat','reserve-activity'] as const;
let initialHash:string|null=null;
const reports=[];
for(const arm of arms){
 telemetry.reset();telemetry.enable();
 const sim:Simulation=new Simulation({seed,world:{predators:0},population:{bands,peoplePerBand:bands===1?12:4,startingTech:[]},
    knowledge:{conceptionBase:0,trialChance:0}});
 if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
 const initial:string=createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 if(initialHash===null)initialHash=initial;else assert.equal(initial,initialHash,'initial checkpoint differs');
 const founders=sim.livingPeople();
 const adultIds=new Set(founders.filter(p=>!p.isChild).map(p=>p.id));
 const founderIds=new Set(founders.map(p=>p.id));
 if(arm!=='control')beginBodyEnergyLab(founders,{ticksPerDay:sim.config.time.ticksPerDay,
   hungerRate:sim.config.needs.hungerRate,criticalDamage:sim.config.needs.criticalDamage,variableExpenditure:arm==='reserve-activity'});
 try{
  const daily=[];
  const totalSteps=sim.config.time.ticksPerDay*sim.config.time.daysPerSeason*8;
  let peak=founders.length;
  for(let tick=1;tick<=totalSteps;tick++){
   sim.step();
   peak=Math.max(peak,sim.livingPeople().length);
   if(tick%sim.config.time.ticksPerDay===0||tick===totalSteps){
    const people=sim.livingPeople(),rows=bodyEnergyLabRows(),aliveRows=rows.filter(x=>x.alive);
    daily.push({day:sim.time.day,season:sim.time.season,alive:people.length,
      adultFoundersAlive:people.filter(p=>adultIds.has(p.id)).length,
      hungerMean:people.length?people.reduce((s,p)=>s+p.needs.hunger,0)/people.length:null,
      reserveMean:aliveRows.length?aliveRows.reduce((s,p)=>s+p.reserveDays,0)/aliveRows.length:null,
      depleted:aliveRows.filter(x=>x.reserve<=1e-8).length,
      totalUncovered:rows.reduce((s,p)=>s+p.uncovered,0),
      damage:rows.reduce((s,p)=>s+p.damage,0)});
   }
  }
  const people=[...sim.peopleById.values()],rows=bodyEnergyLabRows();
  const deaths:Record<string,number>={},adultDeaths:Record<string,number>={};
  for(const p of people)if(!p.alive){
   const cause=p.causeOfDeath??'unknown';deaths[cause]=(deaths[cause]??0)+1;
   if(adultIds.has(p.id))adultDeaths[cause]=(adultDeaths[cause]??0)+1;
  }
  assert.ok(rows.every(x=>x.accountingError<1e-6),'energy ledger fails conservation');
  const living=sim.livingPeople();
  const report={seed,bands,arm,initialHash,founders:founders.length,adultFounders:adultIds.size,
   alive:living.length,adultFoundersAlive:living.filter(p=>adultIds.has(p.id)).length,
   births:people.filter(p=>!founderIds.has(p.id)).length,peak,deaths,adultDeaths,
   viableBands:new Set(living.filter(p=>p.sex==='female'&&!p.isChild&&p.years<45&&living.some(q=>q.bandId===p.bandId&&q.sex==='male'&&!q.isChild)).map(p=>p.bandId)).size,
   labRows:rows,daily,techs:[...new Set(people.flatMap(p=>[...p.knownTech]))].sort()};
  reports.push(report);
  writeFileSync('body-autonomy.json',JSON.stringify({seed,bands,complete:reports.length===arms.length,reports},null,2));
  console.log('BODY_AUTONOMY '+JSON.stringify({...report,daily:undefined,labRows:undefined,
    energy:{intake:rows.reduce((s,p)=>s+p.intake,0),demand:rows.reduce((s,p)=>s+p.demand,0),
      damage:rows.reduce((s,p)=>s+p.damage,0),minimumDays:rows.length?Math.min(...rows.map(p=>p.minimumDays)):null,
      maxError:rows.length?Math.max(...rows.map(p=>p.accountingError)):null}}));
 }finally{endBodyEnergyLab();}
}
