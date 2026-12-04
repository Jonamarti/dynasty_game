/** Exact current master/candidate replay of the first CI shard through millers.
 * Instrumentation logs only positive intakes; compare normalized full reports.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {SCENARIOS, runScenario, markMatrixRun, type Report} from './simcheck.ts';
import {selectScenarios} from './scenario-selection.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {beginSightBelongingAudit, endSightBelongingAudit} from '../src/sim/core/M16SightBelongingAudit.ts';

const arm=process.env.TRACE_ARM, mode=process.env.TRACE_MODE;
assert(arm==='control'||arm==='candidate');
assert(mode==='clean'||mode==='observed');
markMatrixRun();
const selected=selectScenarios(Object.values(SCENARIOS),undefined,true).filter((_,i)=>i%4===0);
const names=['century','millers'];
assert(names.every(name=>selected.some(s=>s.name===name)));
const normalize=(report:Report)=>{
  const {wallClockMs,stepsPerSecond,checks,...state}=report;
  return {...state,checks:checks.filter(c=>c.id!=='perf-budget')};
};
const results=[];
for(const scenario of selected){
  console.log('TRACE_SCENARIO '+scenario.name);
  const measured=names.includes(scenario.name);
  if(measured)beginSightBelongingAudit();
  const report=runScenario(scenario);
  if(!measured)continue;
  const audit=endSightBelongingAudit();
  const observed=normalize(report);
  const ranked=[...report.moodChoice.belongingTalk].sort((a,b)=>a.mood-b.mood);
  const third=Math.floor(ranked.length/3);
  const low=ranked.slice(0,third),high=ranked.slice(ranked.length-third);
  const end=report.samples.at(-1);
  const summary={
    arm,mode,scenario:scenario.name,seed:report.seed,steps:report.stepsSimulated,
    reportSha256:createHash('sha256').update(stableJson(observed)).digest('hex'),
    wise:report.telemetry.ate_toxic_wise??0,
    unwise:report.telemetry.ate_toxic_unwise??0,
    poisoned:report.telemetry.poisoned_toxic_berries??0,
    hillSightings:report.telemetry.intruder_sighted??0,
    beyondBase:report.telemetry.intruder_sighted_beyond_base??0,
    belonging:{samples:ranked.length,third,lowTalk:low.filter(x=>x.talk).length,
      highTalk:high.filter(x=>x.talk).length},
    end,endPopulation:end?.population,
    checks:report.checks.filter(c=>['the-wise-avoid-baneberries','hills-see-farther','moods-move-choices','population-persists'].includes(c.id))
  };
  console.log('WITHDRAWAL_REPLAY_SUMMARY '+JSON.stringify(summary));
  results.push({summary,report:observed,audit});
  if(scenario.name==='millers')break;
}
assert.deepEqual(results.map(r=>r.summary.scenario),names);
writeFileSync('poison-route-report.json',JSON.stringify(results,null,2)+'\n');
