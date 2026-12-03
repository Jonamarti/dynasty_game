/** Run the actual historical shard up to millers. No engine changes; both arms use the same validated observer overlay. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {SCENARIOS,runScenario,markMatrixRun,type Report} from './simcheck.ts';
import {selectScenarios} from './scenario-selection.ts';
import {discoveryRouteEvidence} from './discovery-evidence.ts';
const arm=process.env.TRACE_ARM;
assert(arm==='control'||arm==='candidate');
markMatrixRun();
const scenarios=selectScenarios(Object.values(SCENARIOS),undefined,true).filter((_,i)=>i%4===0);
assert(scenarios.some(s=>s.name==='millers'),'historical shard missing millers');
let found:Report|undefined;
for(const scenario of scenarios){
 console.log('TRACE_SCENARIO '+scenario.name);
 const report=runScenario(scenario);
 if(scenario.name==='millers'){found=report;break;}
}
assert(found);
const report=found;
const counters=Object.fromEntries(Object.entries(report.telemetry)
 .filter(([key])=>key.startsWith('spark_')||key.startsWith('conceived_')));
const discovery=discoveryRouteEvidence(report.telemetry);
const oldSparkTotal=Object.entries(counters)
 .filter(([key])=>key.startsWith('spark_')).reduce((n,[,value])=>n+value,0);
const checks=report.checks.filter(c=>['discovery-is-situated','jobs-bias-work','sleep-restores'].includes(c.id));
assert.equal(checks.length,3);
const summary={arm,scenario:report.scenario,seed:report.seed,steps:report.stepsSimulated,
 counters,discovery,oldSparkTotal,checks,
 labourCounters:Object.fromEntries(Object.entries(report.telemetry).filter(([key])=>key.includes('division_of_labour')||key.includes('job'))),
 jobs:report.jobs,sleepStarts:report.wildlife.sleepStarts,
 sleepFatigueFalls:report.wildlife.sleepFatigueFalls,
 buildings:report.buildings,home:report.home,
};
console.log('MILLERS_EVIDENCE '+JSON.stringify(summary));
writeFileSync('millers-evidence.json',JSON.stringify(summary,null,2)+'\n');
writeFileSync('millers-report.json',JSON.stringify(report,null,2)+'\n');
