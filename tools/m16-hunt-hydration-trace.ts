/** Diagnostic only. Follow the historical shard order and use the real harness. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {SCENARIOS, runScenario, markMatrixRun, type Report} from './simcheck.ts';
import {selectScenarios} from './scenario-selection.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const arm=process.env.TRACE_ARM;
if(arm!=='original'&&arm!=='hydration-overlay')throw new Error('unknown arm');
const mode=process.env.TRACE_MODE;
if(mode!=='clean'&&mode!=='observed')throw new Error('unknown mode');
markMatrixRun();
const selected=selectScenarios(Object.values(SCENARIOS),undefined,true).filter((_,i)=>i%4===0);
assert(selected.some(s=>s.name==='generations'),'missing historical generations shard');
const normalize=(report:Report)=>{
 const {wallClockMs,stepsPerSecond,checks,...state}=report;
 return {...state,checks:checks.filter(c=>c.id!=='perf-budget')};
};
let result:unknown;
for(const scenario of selected){
 console.log('TRACE_SCENARIO '+scenario.name);
 const report=runScenario(scenario);
 if(scenario.name!=='generations')continue;
 const observed=normalize(report);
 const summary={
  arm,mode,scenario:scenario.name,seed:report.seed,steps:report.stepsSimulated,
  reportSha256:createHash('sha256').update(stableJson(observed)).digest('hex'),
  wise:report.telemetry.ate_toxic_wise??0,
  unwise:report.telemetry.ate_toxic_unwise??0,
  poisoned:report.telemetry.poisoned_toxic_berries??0,
  check:report.checks.find(c=>c.id==='the-wise-avoid-baneberries'),
 };
 console.log('POISON_ROUTE_SUMMARY '+JSON.stringify(summary));
 result={summary,report:observed};
 break;
}
assert(result,'generations was not executed');
writeFileSync('poison-route-report.json',JSON.stringify(result,null,2)+'\n');
