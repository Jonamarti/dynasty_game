import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceThermal} from './m16-thermal-prototype.mjs';
function repeat(initial,env,ticks){let r={state:initial};for(let i=0;i<ticks;i++)r=advanceThermal(r.state,env);return r;}
test('brief surface chill clears in a genuinely warm place without core debt',()=>{
 const r=repeat({discomfort:50,coreDebt:0},{temperature:-1,insulation:.85,heat:.6},2);
 assert.ok(r.state.discomfort<8);assert.equal(r.state.coreDebt,0);assert.ok(r.comfortableEnough);
});
test('core deficit survives the disappearance of surface discomfort',()=>{
 const r=repeat({discomfort:90,coreDebt:60},{temperature:-1,insulation:.85,heat:.6},3);
 assert.ok(r.state.discomfort<8);assert.ok(r.state.coreDebt>50);assert.equal(r.needsUrgentWarmth,true);assert.equal(r.comfortableEnough,false);
});
test('shivering costs energy but mild compensated cold does not create core deficit',()=>{
 const r=advanceThermal({discomfort:0,coreDebt:0},{temperature:-.6});
 assert.ok(r.shiver>0);assert.ok(r.extraEnergyMultiplier>0);assert.ok(r.state.discomfort>0);assert.equal(r.state.coreDebt,0);
});
test('limited energy increases thermal deficit in the same weather',()=>{
 const s={discomfort:30,coreDebt:0},normal=repeat(s,{temperature:-.7},30),depleted=repeat(s,{temperature:-.7,fuelFraction:.1},30);
 assert.equal(normal.state.coreDebt,0);assert.ok(depleted.state.coreDebt>20);
});
test('strong insulation reduces loss but does not fabricate external heat',()=>{
 const a=advanceThermal({discomfort:0,coreDebt:0},{temperature:-1}),b=advanceThermal({discomfort:0,coreDebt:0},{temperature:-1,insulation:.6});
 assert.ok(b.loss<a.loss);assert.equal(a.externalHeat,0);assert.equal(b.externalHeat,0);
});
test('wet cold and immersion raise the real loss, not an arbitrary extra hunger meter',()=>{
 const s={discomfort:0,coreDebt:0},dry=advanceThermal(s,{temperature:-.7}),wet=advanceThermal(s,{temperature:-.7,wet:true}),swim=advanceThermal(s,{temperature:-.7,wet:true,swimming:true});
 assert.ok(wet.loss>dry.loss);assert.ok(swim.loss>wet.loss);assert.ok(swim.state.coreDebt>wet.state.coreDebt);
});
test('heat and safe rest can resolve a core deficit but not instantly',()=>{
 const s={discomfort:90,coreDebt:60},env={temperature:-1,insulation:.85,heat:.6};
 assert.ok(repeat(s,env,1).state.coreDebt>0);assert.equal(repeat(s,env,100).state.coreDebt,0);
});
test('no calendar rule or shivering expenditure in thermally comfortable conditions',()=>{
 const r=advanceThermal({discomfort:0,coreDebt:0},{temperature:.5});
 assert.equal(r.shiver,0);assert.equal(r.extraEnergyMultiplier,0);assert.equal(r.state.coreDebt,0);
});
test('invalid inputs do not create thermal energy or negative loss',()=>{
 for(const x of [NaN,Infinity,-.1,1.1])assert.throws(()=>advanceThermal({discomfort:0,coreDebt:0},{temperature:-1,insulation:x}),RangeError);
});
