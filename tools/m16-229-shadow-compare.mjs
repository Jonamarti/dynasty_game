import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [dir,seed]=process.argv.slice(2);
const c=JSON.parse(readFileSync(dir+'/clean.json','utf8')),v=JSON.parse(readFileSync(dir+'/observed.json','utf8'));
const expected={'1':'beabf6f9','2':'7aabc27f','3':'69fec403'};
assert.equal(c.pin,expected[seed]);assert.equal(v.pin,c.pin);assert.equal(c.initial,v.initial);assert.equal(c.final,v.final);
assert.deepEqual(c.samples,v.samples);assert.deepEqual(c.report,v.report);assert.deepEqual(c.max,v.max);
const totals={};
for(const a of v.adults)for(const [key,n] of Object.entries(a.totals))totals[key]=(totals[key]??0)+n;
const summary={seed,parity:true,pin:c.pin,trackedAdults:v.adults.length,all:v.all,phaseCounts:v.phaseCounts,totals,
 minEnergyReserve:Math.min(...v.adults.map(a=>a.energy.reserve)),maxSleepDebt:Math.max(...v.adults.map(a=>a.sleep.sleepDebt)),
 minWater:Math.min(...v.adults.map(a=>a.water.water)),
 note:'Provisional proxy units, fixed-quality/flat-effort, initial adults only, no clinical or survival claim. Unobserved phase counted separately. No gameplay effects.'};
writeFileSync(dir+'/summary.json',JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary));
