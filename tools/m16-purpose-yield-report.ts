/**
 * Same six seeds as the previous paired comparison; exploratory reuse, not a held-out cohort. Each invocation is a fresh process, so
 * ID allocation and other module state cannot leak from another seed.
 * This is a paired exploratory experiment, NOT the historical matrix run.
 */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {SCENARIOS,runScenario,markMatrixRun} from './simcheck.ts';

const seeds=["yield-pilot-01","yield-pilot-02","yield-pilot-03","yield-pilot-04","yield-pilot-05","yield-pilot-06"] as const;
const seed=process.env.TRACE_SEED!;
const arm=process.env.TRACE_ARM!;
assert(seeds.some(s=>s===seed),'undeclared seed');
assert(['carried','confidence-only','purpose-split','split-confidence'].includes(arm));
const template=SCENARIOS.millers!;
assert.equal(template.steps,36000);
assert(!template.world,'expected a newly generated world');
const scenario={...template,config:{...template.config,seed}};
markMatrixRun();
const r=runScenario(scenario);
const {wallClockMs,stepsPerSecond,...report}=r;
assert.equal(r.seed,seed);
const evidence={arm,seed,node:process.versions.node,v8:process.versions.v8,report,
  performance:{wallClockMs,stepsPerSecond}};
writeFileSync('purpose-yield/'+seed+'.json',JSON.stringify(evidence,null,2)+'\n');
console.log('PURPOSE_YIELD_RUN '+JSON.stringify({arm,seed,steps:r.stepsSimulated,
  final:r.samples.at(-1),births:r.telemetry.birth??0,jobs:r.telemetry.job_assigned??0}));
