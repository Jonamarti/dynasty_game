import test from 'node:test';
import assert from 'node:assert/strict';
import {createBody,elapse,POLICY} from './m16-body-energy.mjs';
import {stepThermalEnergy,DAYS_PER_STEP} from './m16-230-thermal-energy.mjs';
const thermal={discomfort:0,coreDebt:0};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('ordinary expenditure plus paid shivering exactly once; appetite not doubled',()=>{
 const b=createBody(),opts={activity:'hunt',variableExpenditure:true};
 const r=stepThermalEnergy(b,thermal,{temperature:-.7},opts);
 const normal=elapse(b,DAYS_PER_STEP,opts);
 assert.ok(r.shiver.drawn>0);
 near(r.shiver.demand,POLICY.basePerDay*DAYS_PER_STEP*r.heat.extraEnergyMultiplier);
 near(b.reserve-r.body.reserve,r.normal.drawn+r.shiver.drawn);
 near(r.body.hunger,normal.state.hunger);near(r.uncovered,0);
});
test('depleted body does not borrow shivering energy',()=>{
 const b=createBody({reserveDays:0});
 const r=stepThermalEnergy(b,thermal,{temperature:-.7});
 assert.equal(r.heat.shiver,0);assert.equal(r.shiver.demand,0);
 assert.ok(r.thermal.coreDebt>0);near(r.uncovered,r.normal.uncovered);
});
test('partially affordable shivering spends only remaining reserve',()=>{
 const b=createBody({reserveDays:DAYS_PER_STEP*1.1});
 const r=stepThermalEnergy(b,thermal,{temperature:-1});
 assert.ok(r.heat.shiver>0&&r.heat.shiver<.6);
 near(r.body.reserve,0);near(r.shiver.uncovered,0);
});
test('warm environment adds neither expenditure nor appetite',()=>{
 const b=createBody();const r=stepThermalEnergy(b,thermal,{temperature:.5});
 assert.equal(r.heat.shiver,0);assert.deepEqual(r.body,r.normal.state);
});
test('severe core debt survives quick surface warming',()=>{
 const b=createBody();let s={body:b,thermal:{discomfort:90,coreDebt:60}};
 for(let i=0;i<3;i++)s=stepThermalEnergy(s.body,s.thermal,{temperature:-1,insulation:.85,heat:.6});
 assert.ok(s.thermal.discomfort<8);assert.ok(s.thermal.coreDebt>50);
});
test('same appetite with different reserves produces different thermal risk',()=>{
 const a=createBody({reserveDays:5,hunger:40}),b=createBody({reserveDays:0,hunger:40});
 const x=stepThermalEnergy(a,thermal,{temperature:-.7}),y=stepThermalEnergy(b,thermal,{temperature:-.7});
 near(x.body.hunger,y.body.hunger);assert.ok(y.thermal.coreDebt>x.thermal.coreDebt);
});
test('no physical state or inputs mutated and no hydration or sleep output',()=>{
 const b=Object.freeze(createBody()),t=Object.freeze({...thermal}),e=Object.freeze({temperature:-.7});
 const r=stepThermalEnergy(b,t,e);
 assert.equal(b.hunger,0);assert.equal(t.coreDebt,0);assert.equal(e.temperature,-.7);
 assert.equal('hydration' in r,false);assert.equal('sleep' in r,false);
});
test('zero need factor cannot create free shivering',()=>{
 const r=stepThermalEnergy(createBody(),thermal,{temperature:-.7},{needFactor:0});
 assert.equal(r.heat.shiver,0);assert.equal(r.demand,0);
});
