import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [dir,seed]=process.argv.slice(2);
const c=JSON.parse(readFileSync(dir+'/clean.json','utf8')),v=JSON.parse(readFileSync(dir+'/observed.json','utf8'));
const expected={'1':'beabf6f9','2':'7aabc27f','3':'69fec403'};
if(seed!=='winter')assert.equal(c.pin,expected[seed]);
assert.equal(c.scenario,v.scenario);assert.equal(c.steps,v.steps);assert.deepEqual(c.legacy,v.legacy);assert.equal(v.pin,c.pin);assert.equal(c.initial,v.initial);assert.equal(c.final,v.final);
assert.deepEqual(c.samples,v.samples);assert.deepEqual(c.report,v.report);assert.deepEqual(c.max,v.max);
const totals={};
for(const a of v.adults)for(const [key,n] of Object.entries(a.totals))totals[key]=(totals[key]??0)+n;
const thermal={};for(const a of v.adults)for(const [k,n] of Object.entries(a.thermalTotals)){
 if(k==='lastTick')continue;
 thermal[k]=k.startsWith('max')?Math.max(thermal[k]??0,n):(thermal[k]??0)+n;
}
assert(v.decisionAudit.totals.executions>0);
assert(v.decisionAudit.totals.matchedChoices>0);
writeFileSync(dir+'/decision-audit.json',JSON.stringify(v.decisionAudit,null,2)+'\n');
console.log(JSON.stringify({decisionAudit:v.decisionAudit.totals,byAction:v.decisionAudit.byAction}));
const summary={seed,scenario:v.scenario,steps:v.steps,legacy:v.legacy,thermal,parity:true,pin:c.pin,trackedAdults:v.adults.length,all:v.all,phaseCounts:v.phaseCounts,totals,
 minEnergyReserve:Math.min(...v.adults.map(a=>a.energy.reserve)),maxSleepDebt:Math.max(...v.adults.map(a=>a.sleep.sleepDebt)),
 minWater:Math.min(...v.adults.map(a=>a.water.water)),
 note:'Provisional six-minute thermal coefficients; positive legacy coldRate enables but does not scale prototype, core debt starts at zero; fixed-quality/flat-effort, initial adults only, no clinical or survival claim. Winter pair is same-arm parity, not a population prediction or an assertion of matrix-run equivalence. No gameplay effects.'};
writeFileSync(dir+'/summary.json',JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary));
