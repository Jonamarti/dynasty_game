import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const expected={
 '1':{actor:29,step:1271,value:59.09090909090909,hash:'df366c09'},
 '2':{actor:1,step:1581,value:0,hash:'d3529211'},
 '3':{actor:5,step:1357,value:41.935483870967744,hash:'302c5244'}
};
const data={};
let seed;
for(const line of readFileSync('arm/fruit-first.log','utf8').split('\n')){
 const m=line.match(/^FRUIT_(SEED|START|PULL|END|FINISH|HASH) (.+)$/);
 if(!m)continue;
 const row=JSON.parse(m[2]),type=m[1];
 if(type==='SEED'){seed=row.seed;assert(!data[seed]);data[seed]={events:[],runtime:row,hash:null};continue;}
 assert(seed&&data[seed]);
 if(type==='HASH'){assert.equal(row.seed,seed);data[seed].hash=row.hash;}
 else data[seed].events.push({...row,type});
}
assert.equal(Object.keys(data).length,3);
const summary=[];
for(const [id,known] of Object.entries(expected)){
 const {events,runtime,hash}=data[id];
 assert.equal(hash,known.hash);
 const firstOwn=events.findIndex(e=>e.type==='FINISH'&&e.actor===known.actor&&Math.abs(e.tick-known.step)<=1&&Math.abs(e.observed-known.value)<1e-8);
 assert(firstOwn>=0,'historical first own fruit belief not reproduced for seed '+id);
 const finish=events[firstOwn];
 const startIndex=events.findLastIndex((e,i)=>i<firstOwn&&e.type==='START'&&e.actor===known.actor);
 assert(startIndex>=0,'no start');
 const attempt=events.slice(startIndex,firstOwn+1).filter(e=>e.actor===known.actor);
 const pulls=attempt.filter(e=>e.type==='PULL');
 const sum=fn=>pulls.reduce((n,r)=>n+fn(r),0);
 const carriedNutrition=sum(r=>r.carried*r.nutritionPerUnit);
 const sourceNutrition=sum(r=>r.eatenAtSource*r.nutritionPerUnit);
 assert(Math.abs(carriedNutrition-finish.carriedNutrition)<1e-8,'unreconciled carried yield');
 const result={seed:id,hash,runtime,actor:known.actor,start:attempt[0],finish,
   end:attempt.findLast(e=>e.type==='END')??null,
   pullCount:pulls.length,carriedUnits:sum(r=>r.carried),sourceEatenUnits:sum(r=>r.eatenAtSource),
   carriedNutrition,sourceNominalNutrition:sourceNutrition,
   zeroReason:finish.observed!==0?'nonzero':sourceNutrition>0?'consumed-at-source-excluded':pulls.length?'zero-carried-after-pull':'no-completed-extraction',
   pulls};
 console.log('FRUIT_FIRST_SUMMARY '+JSON.stringify(result));summary.push(result);
}
writeFileSync('fruit-first-summary.json',JSON.stringify(summary,null,2)+'\n');
console.log('Pinned candidate hashes unchanged; nominal nutrition is not effective hunger reduction. No baseline write.');
