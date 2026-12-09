import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const results=[];
for(const variant of ['private-homes','no-roof']){
 const read=mode=>JSON.parse(readFileSync(dir+'/'+variant+'-'+mode+'.json','utf8'));
 const a=read('clean'),b=read('observed');
 assert.equal(a.seed,seed);assert.equal(b.seed,seed);
 assert.equal(a.variant,variant);assert.equal(b.variant,variant);
 assert.equal(a.initial,b.initial);assert.equal(a.final,b.final,'Observer changes actual replay');
 assert.deepEqual(a.after,b.after);assert.deepEqual(a.telemetry,b.telemetry);
 assert.equal(b.after.tick-b.before.tick,b.limit);
 assert.equal(b.nights.length,5*b.days);
 assert.equal(b.conceptionChance,0.12);
 const sum=(key)=>b.attempts.reduce((n,r)=>n+(r.measured[key]??0),0);
 for(const key of ['conception_attempt','conception_expected_rolls','conception','conception_roll_miss','conception_no_roof'])
  assert(Math.abs(sum(key)-(b.telemetry[key]??0))<1e-8,'Attempt ledger mismatch '+key);
 assert.equal(b.pregnancies.length,b.telemetry.conception??0);
 assert.equal(b.births.length,b.telemetry.birth??0);
 for(const p of b.pregnancies){
  const r=b.attempts.find(a=>a.mother===p.mother&&a.day===p.day&&a.measured.conception===1);
  assert(r?.shared,'Conception without actual common roof');
  assert.equal(p.gestationLeft,b.gestation);
 }
 for(const baby of b.births){
  const conceived=b.pregnancies.find(p=>p.mother===baby.mother&&p.father===baby.father&&
   baby.day-p.day===b.gestation);
  assert(conceived,'Birth without matching observed full gestation');
 }
 const status=variant==='private-homes'?
  b.births.length?'birth-observed':b.sharedEligibleAttempts?'no-birth-despite-opportunity':'no-shared-opportunity':
  b.sharedRoofNights===0&&b.pregnancies.length===0&&b.births.length===0?'negative-control-held':
  'control-acquired-roof-or-unexpected-outcome';
 results.push({seed,variant,status,sameBuildParity:true,days:b.days,gestation:b.gestation,
  births:b.births,pregnancies:b.pregnancies,distinctMothersWithBirth:new Set(b.births.map(x=>x.mother)).size,
  sharedRoofNights:b.sharedRoofNights,assignedRoofNights:b.assignedRoofNights,
  privateAssignedRoofNights:b.privateAssignedRoofNights,sharedEligibleAttempts:b.sharedEligibleAttempts,
  sharedExpectedRolls:b.sharedExpectedRolls,choices:b.choices,finalLiving:b.after.living,
  counters:Object.fromEntries(Object.entries(b.telemetry).filter(([k])=>/conception|pregnancy_loss|birth|roof_full/.test(k)))});
}
writeFileSync(dir+'/comparison.json',JSON.stringify({seed,results},null,2)+'\n');
console.log(JSON.stringify({seed,results},null,2));
