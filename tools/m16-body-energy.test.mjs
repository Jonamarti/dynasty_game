import test from 'node:test';
import assert from 'node:assert/strict';
import {createBody,receive,elapse,condition,POLICY} from './m16-body-energy.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('short fasting creates appetite but does not damage a normally nourished adult',()=>{
 const s=createBody({reserveDays:5,hunger:70}),r=elapse(s,2);
 close(r.state.hunger,96.4);close(condition(r.state).reserveDays,3);
 close(r.damage,0);close(condition(r.state).maxRecoverableHealth,100);
});
test('more reserves buffer the same food shortage for longer',()=>{
 const lean=elapse(createBody({reserveDays:1}),4),rich=elapse(createBody({reserveDays:8}),4);
 close(lean.damage,28.8);close(rich.damage,0);close(condition(rich.state).reserveDays,4);
});
test('depletion lowers recovery ceiling without instant damage before grace',()=>{
 const a=elapse(createBody({reserveDays:2}),1);
 close(condition(a.state).maxRecoverableHealth,82.5);close(a.damage,0);
 const b=elapse(a.state,2);close(b.state.reserve,0);close(b.damage,0);
 const c=elapse(b.state,1);close(c.damage,14.4);close(condition(c.state).maxRecoverableHealth,65);
});
test('a meal while satiated banks actual surplus instead of deleting it',()=>{
 const s=createBody({reserveDays:5,hunger:0}),r=receive(s,14);
 close(r.state.hunger,0);close(r.state.reserve-s.reserve,14);close(r.deposited,14);
});
test('real fractional intake, not an offered full unit, determines credit',()=>{
 const s=createBody(),r=receive(s,14*0.25);
 close(r.state.reserve-s.reserve,3.5);
});
test('a rejected or regurgitated meal receives no energy when assimilation is zero',()=>{
 const s=createBody();assert.deepEqual(receive(s,0).state,s);
});
test('overfeeding is bounded and explicitly accounts for overflow',()=>{
 const s=createBody({reserveDays:11}),r=receive(s,40);
 close(condition(r.state).reserveDays,12);close(r.deposited,13.2);close(r.overflow,26.8);
 close(r.repaid+r.deposited+r.overflow,40);
});
test('a previously uncovered deficit is repaid before reserve can accumulate',()=>{
 const s=elapse(createBody({reserveDays:0}),2).state,r=receive(s,40);
 close(r.repaid,26.4);close(r.deposited,13.6);close(r.state.debt,0);
});
test('equal daily intake and expenditure neither fattens nor depletes the body',()=>{
 const s=createBody(),r=elapse(receive(s,POLICY.basePerDay).state,1);
 close(r.state.reserve,s.reserve);close(r.state.debt,0);
});
test('no calendar rule fills reserves; seasonal surplus and shortage are the cause',()=>{
 let s=createBody();
 for(let i=0;i<10;i++)s=elapse(receive(s,19.8).state,1).state;
 const autumn=s.reserve;assert.ok(autumn>createBody().reserve);
 for(let i=0;i<10;i++)s=elapse(receive(s,6.6).state,1).state;
 assert.ok(s.reserve<autumn);close(s.reserve,createBody().reserve);
});
test('flat demand arm isolates the reserve effect from activity changes',()=>{
 const s=createBody();
 assert.deepEqual(elapse(s,1,{activity:'sleep'}),elapse(s,1,{activity:'hunt'}));
});
test('activity arm raises expenditure without changing appetite or duplicating food',()=>{
 const s=createBody(),sleep=elapse(s,1,{activity:'sleep',variableExpenditure:true}),
 hunt=elapse(s,1,{activity:'hunt',variableExpenditure:true});
 close(sleep.demand,8.58);close(hunt.demand,18.48);
 close(sleep.state.hunger,hunt.state.hunger);
});
test('need multiplier is applied once to appetite and energy',()=>{
 const r=elapse(createBody(),1,{needFactor:1.5});
 close(r.demand,19.8);close(r.state.hunger,19.8);
});
test('moderate reserves are useful, only extremes reduce pace',()=>{
 close(condition(createBody({reserveDays:5})).pace,1);
 close(condition(createBody({reserveDays:8})).pace,1);
 close(condition(createBody({reserveDays:12})).pace,0.9);
 close(condition(createBody({reserveDays:0})).pace,0.75);
});
test('one-day and tick subdivisions agree on expenditure, damage and debt',()=>{
 let state=createBody({reserveDays:1}),damage=0;
 for(let i=0;i<960;i++){const r=elapse(state,1/240);state=r.state;damage+=r.damage;}
 const once=elapse(createBody({reserveDays:1}),4);
 close(state.reserve,once.state.reserve);close(state.debt,once.state.debt);
 close(state.hunger,once.state.hunger);close(damage,once.damage);
});
test('invalid negative and nonfinite inputs cannot create energy',()=>{
 const s=createBody();
 for(const x of [-1,NaN,Infinity]){assert.throws(()=>receive(s,x),RangeError);assert.throws(()=>elapse(s,x),RangeError);}
 assert.throws(()=>createBody({reserveDays:13}),RangeError);
});
