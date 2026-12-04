import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const read = (scenario, mode) => JSON.parse(readFileSync('evidence/' + scenario + '-' + mode + '/work-evidence.json', 'utf8'));
const sum = (rows, field) => rows.reduce((n, row) => n + row[field], 0);
const nearly = (a,b,label) => assert(Math.abs(a-b) <= 1e-8 * Math.max(1,Math.abs(a),Math.abs(b)), label + ': ' + a + ' != ' + b);
const summaries = [];
for (const scenario of ['millers', 'labour']) {
  const off = read(scenario, 'off'), on = read(scenario, 'on');
  assert.equal(off.target, scenario); assert.equal(on.target, scenario);
  assert.equal(off.mode,'off'); assert.equal(on.mode,'on');
  assert.equal(off.audit,null); assert(on.audit);
  assert.deepEqual(on.report, off.report, 'non-performance scenario output changed under instrumentation');
  const a = on.audit, counters = on.report.telemetry;
  const complete = Object.values(a.dropped).every(n => n === 0);
  assert(a.attempts.length > 0, 'pilot has no food attempts');
  const keys = new Set([...a.attempts.map(r => r.key), ...a.extractions.map(r => r.key),
    ...a.exposures.map(r => r.key)]);
  const actions = [];
  for (const key of [...keys].sort()) {
    const attempts = a.attempts.filter(r => r.key === key);
    const extractions = a.extractions.filter(r => r.key === key);
    const exposures = a.exposures.filter(r => r.key === key);
    const metric = key.replace(':','_');
    if (a.dropped.attempts === 0) {
      assert.equal(sum(attempts,'beliefSamples'), counters['yield_obs_'+metric+'_n'] ?? 0);
      nearly(sum(attempts,'beliefRateSum'), counters['yield_obs_'+metric+'_sum'] ?? 0, 'yield rate sum '+key);
    }
    if (a.dropped.exposures === 0)
      assert.equal(sum(exposures,'copied'), counters['belief_seen_'+metric] ?? 0);
    actions.push({ key, actors: new Set(attempts.map(r => r.actor)).size,
      attempts: sum(attempts,'count'), ticks: sum(attempts,'ticks'), workTicks: sum(attempts,'workTicks'),
      carriedNutrition: sum(attempts,'carriedNutrition'), beliefSamples: sum(attempts,'beliefSamples'),
      extractions: sum(extractions,'count'), noRoom: sum(extractions,'noRoom'),
      insufficientRoom: sum(extractions,'insufficientRoom'), emptyAfter: sum(extractions,'emptyAfter'),
      exposures: sum(exposures,'count'), copies: sum(exposures,'copied'),
      observers: new Set(exposures.map(r => r.observer)).size,
      actorObserverPairs: exposures.length,
      sources: exposures.reduce((out,r) => { for(const [k,n] of Object.entries(r.sources)) out[k]=(out[k]??0)+n;return out; },{}) });
  }
  if (a.dropped.alongside === 0) assert.equal(sum(a.alongside,'samples'),counters.worked_alongside??0);
  // Exploratory only. Matched resource/tool, at least three extractions per actor,
  // no recorded capacity/depletion limitation and full offered output. No time
  // denominator by resource/tool, no witnessed-completion evidence, no causal
  // attribution to skill. Hunt rows are conditional on success and excluded.
  const groups = new Map();
  for (const r of a.extractions) {
    if(r.key==='yield:hunt'||r.count<3||r.noRoom||r.insufficientRoom||r.emptyAfter||
      Math.abs(r.carriedUnits+r.sourceEatenUnits-r.offeredUnits)>1e-8)continue;
    const key=JSON.stringify([r.key,r.resource,r.tool]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({actor:r.actor,samples:r.count,unitsPerExtraction:(r.carriedUnits+r.sourceEatenUnits)/r.count});
  }
  const matched = [...groups.entries()].filter(([,rows])=>rows.length>=2)
    .map(([context,rows])=>({context:JSON.parse(context),actors:rows.sort((a,b)=>a.actor-b.actor)}));
  const summary = {scenario, steps: on.report.stepsSimulated, seed:on.report.seed,
    parity:true, complete, dropped:a.dropped, actions,
    alongsideSamples:sum(a.alongside,'samples'), alongsidePairs:a.alongside.length,
    matchedContextCount:matched.length, matchedContexts:matched,
    limits:'Extraction averages are not causal skill estimates. No per-context effort, opportunity history or witnessed completions. No hunt comparisons from kills alone. Truncation is reported; not a coverage waiver.',
    performance: {off:off.performance,on:on.performance}};
  summaries.push(summary);
  console.log('WORK_EVIDENCE_SUMMARY '+JSON.stringify({...summary,matchedContexts:matched.slice(0,6).map(g=>({...g,actors:g.actors.slice(0,8)}))}));
}
writeFileSync('work-evidence-summary.json',JSON.stringify(summaries,null,2)+'\n');
