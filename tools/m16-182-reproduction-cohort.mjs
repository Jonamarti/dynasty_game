import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];
const seeds=Array.from({length:8},(_,i)=>'m16-family-'+(i+1));
const rows=seeds.flatMap(seed=>{
 const v=JSON.parse(readFileSync(dir+'/reproduction-'+seed+'/comparison.json','utf8'));
 assert.equal(v.seed,seed);assert.equal(v.results.length,2);
 return v.results;
});
const positive=rows.filter(r=>r.variant==='private-homes'),negative=rows.filter(r=>r.variant==='no-roof');
assert.equal(positive.length,8);assert.equal(negative.length,8);
const hits=positive.filter(r=>r.births.length>0).length;
const p=hits/positive.length,n=positive.length,z=1.96;
const center=(p+z*z/(2*n))/(1+z*z/n);
const half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/(1+z*z/n);
const summary={worlds:n,worldsWithBirth:hits,worldBirthFraction:p,wilson95:[Math.max(0,center-half),Math.min(1,center+half)],
 distinctCouplesWithBirth:positive.reduce((sum,r)=>sum+r.distinctMothersWithBirth,0),
 originalCouples:5*n,negativeControlsHeld:negative.filter(r=>r.status==='negative-control-held').length,
 sharedEligibleAttempts:positive.reduce((sum,r)=>sum+r.sharedEligibleAttempts,0),
 sharedRoofNights:positive.reduce((sum,r)=>sum+r.sharedRoofNights,0),
 assignedRoofNights:positive.reduce((sum,r)=>sum+r.assignedRoofNights,0),
 rows,limitations:'Pilot, small fixed-seed cohort. Couple outcomes within a world are not independent. Zero hunger/thirst ablation excludes resource procurement and survival. No statistical pass threshold yet.'};
writeFileSync(dir+'/cohort.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
if(hits===0||summary.negativeControlsHeld!==n)console.log('::warning::Inspect actual roof opportunities and mechanism outcomes; diagnostic only.');
