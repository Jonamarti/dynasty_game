import test from 'node:test';
import assert from 'node:assert/strict';
import {createBody} from './m16-body-energy.mjs';
import {stepThermalEnergy} from './m16-230-thermal-energy.mjs';
import {assessThermalPlan,physicalEnvironment} from './m16-230-thermal-policy.mjs';
const air=(o={})=>({temperature:-1,clothing:0,buildingShelter:0,covered:false,admitted:false,hearth:0,torch:0,wet:false,swimming:false,...o});
const roof=air({buildingShelter:.95,covered:true,admitted:true,hearth:.6});
const mild=air({temperature:-.1});
const options=(o={})=>({kind:'warmth',known:true,reachable:true,available:true,executorFeasible:true,requiresRoof:true,route:[],stay:{ticks:60,context:roof},...o});
const body=createBody({reserveDays:5,hunger:60});
const state=(coreDebt=45,discomfort=60)=>({coreDebt,discomfort});
const assess=(plan,t=state(),b=body,horizonTicks=120)=>assessThermalPlan({body:b,thermal:t,plan,horizonTicks});
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('wall and denied capacity cannot produce building insulation',()=>{
 assert.equal(physicalEnvironment({...roof,covered:false}).insulation,0);
 assert.equal(physicalEnvironment({...roof,admitted:false}).insulation,0);
 assert.equal(physicalEnvironment(roof).insulation,.95);
 for(const context of [{...roof,covered:false},{...roof,admitted:false}]){
   assert.equal(assess(options({stay:{ticks:60,context}})).reason,'no-physical-admitted-cover');
 }
});
test('unknown, unreachable, unavailable and executor-rejected options fail closed',()=>{
 for(const [fact,reason] of [['known','unknown-target'],['reachable','unreachable-target'],['available','unavailable-target'],['executorFeasible','executor-rejects']])
   assert.deepEqual(assess(options({[fact]:false})),{feasible:false,verdict:'infeasible',reason});
 assert.throws(()=>assess(options({known:undefined})),/missing plan fact/);
});
test('cold wall travel is not credited as shelter before physical arrival',()=>{
 const r=assess(options({route:[{ticks:10,context:air()}]}));
 assert(r.arrivalCoreDebt>45);
 assert(r.peakCoreDebt>=r.arrivalCoreDebt);
 assert(r.projectedThermal.coreDebt<35);
 assert.equal(r.verdict,'candidate');
 assert(r.firstCoreRelief>r.routeTicks);
});
test('surface discomfort alone does not forbid a short feasible task',()=>{
 const r=assess(options({kind:'brief-task',requiresRoof:false,stay:{ticks:4,context:mild}}),state(0,90));
 assert.equal(r.urgentNow,false);assert.equal(r.urgentDuring,false);assert.equal(r.verdict,'candidate');
});
test('comfortable surface does not hide serious core debt',()=>{
 const r=assess(options({kind:'brief-task',requiresRoof:false,stay:{ticks:4,context:mild}}),state(50,0));
 assert.equal(r.urgentNow,true);assert.equal(r.verdict,'avoid');
});
test('short exposure that crosses the core threshold is not a low-risk task',()=>{
 const r=assess(options({kind:'brief-task',requiresRoof:false,stay:{ticks:4,context:air()}}),state(34,0));
 assert.equal(r.urgentNow,false);assert.equal(r.urgentDuring,true);assert.equal(r.verdict,'avoid');
});
test('a label or stationary cold site with no projected recovery is not a warming candidate',()=>{
 const r=assess(options({requiresRoof:false,stay:{ticks:20,context:air()}}));
 assert.equal(r.verdict,'avoid');assert.equal(r.reason,'no-projected-destination-recovery');
});
test('insulation slows loss but provides no external heat',()=>{
 assert.equal(physicalEnvironment({...roof,hearth:0}).heat,0);
 const outside=assess(options({requiresRoof:false,stay:{ticks:10,context:air()}}));
 const inside=assess(options({stay:{ticks:10,context:{...roof,hearth:0}}}));
 assert(inside.projectedThermal.coreDebt<outside.projectedThermal.coreDebt);
});
test('a real outdoor fire can recover debt without a roof label',()=>{
 const r=assess(options({requiresRoof:false,stay:{ticks:60,context:air({temperature:-.2,hearth:.9})}}));
 assert.equal(r.verdict,'candidate');assert(r.projectedThermal.coreDebt<35);
});
test('urgent cold and a short recovery window require review, not a success claim',()=>{
 const r=assess(options({stay:{ticks:1,context:roof}}));
 assert.equal(r.verdict,'review');assert.equal(r.reason,'urgent-debt-not-resolved-in-window');
});
test('an available intake under warm cover can coincide with recovery without creating food',()=>{
 const r=assess(options({kind:'intake'}));
 assert.equal(r.verdict,'candidate');assert.equal(r.reason,'essential-action-with-projected-warming');
 assert(r.projectedBody.hunger>=body.hunger);assert(r.projectedBody.reserve<body.reserve);
});
test('competing essential needs and severe exposure are explicitly reviewable',()=>{
 const r=assess(options({kind:'intake',requiresRoof:false,stay:{ticks:5,context:air()}}));
 assert.equal(r.verdict,'review');assert.equal(r.reason,'competing-physiological-risk');
});
test('sleep and rest that would immediately be stopped cannot be called feasible',()=>{
 for(const kind of ['sleep','rest'])assert.equal(assess(options({kind,executorFeasible:false})).reason,'executor-rejects');
});
test('return to warmth after a brief task accounts for every exposed tick',()=>{
 const r=assess(options({route:[{ticks:5,context:mild},{ticks:4,context:air({wet:true})}],stay:{ticks:60,context:roof}}),state(10));
 assert.equal(r.elapsed,69);assert.equal(r.routeTicks,9);
 assert(r.projectedThermal.coreDebt<10);
});
test('low reserve forbids nonessential task; no free shiver fuel or energy',()=>{
 const empty=createBody({reserveDays:0,hunger:60});
 const r=assess(options({kind:'brief-task',requiresRoof:false,stay:{ticks:5,context:mild}}),state(0),empty);
 assert.equal(r.verdict,'avoid');assert(r.uncovered>0);close(r.shiverDemand,0);close(r.drawn,0);
});
test('projection matches repeated original ledger steps and never mutates input',()=>{
 const b={...body},t=state(),before=JSON.stringify({b,t});
 const r=assess(options({requiresRoof:false,stay:{ticks:8,context:air()}}),t,b);
 let bb=b,tt=t,demand=0;
 for(let i=0;i<8;i++){const s=stepThermalEnergy(bb,tt,physicalEnvironment(air()),{needFactor:1,variableExpenditure:false});bb=s.body;tt=s.thermal;demand+=s.demand;}
 assert.deepEqual(r.projectedBody,bb);assert.deepEqual(r.projectedThermal,tt);
 close(r.ordinaryDemand+r.shiverDemand,demand);
 close(r.drawn+r.uncovered,demand);assert.equal(JSON.stringify({b,t}),before);
});
test('a route beyond the caller horizon is not a recovery option',()=>{
 assert.equal(assess(options({route:[{ticks:100,context:air()}]})).reason,'beyond-horizon');
 assert.throws(()=>assess(options(),state(),body,241),/experimental bound/);
 assert.throws(()=>assess(options({stay:{ticks:0,context:roof}})),/stay ticks/);
});
test('invalid physical facts or nonfinite values are rejected',()=>{
 assert.throws(()=>physicalEnvironment({...roof,covered:undefined}),/missing physical fact/);
 assert.throws(()=>physicalEnvironment({...roof,temperature:NaN}),/invalid temperature/);
 assert.throws(()=>physicalEnvironment({...roof,buildingShelter:2}),/invalid buildingShelter/);
});
