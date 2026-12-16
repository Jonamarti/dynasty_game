import test from 'node:test';
import assert from 'node:assert/strict';
import {createShadow,needs,validateShadow,executed,close} from './m16-229-shadow-ledger.mjs';
import {initThermal,observeThermal,validateThermal} from './m16-230-thermal-shadow-ledger.mjs';
const setup=()=>{const s=createShadow({hunger:40,thirst:30,ticksPerDay:240,hungerRate:.055});initThermal(s,0);return s;};
const event=(o={})=>({tick:1,coldRate:.06,coldBefore:0,coldAfter:1,temperature:-.7,carried:0,buildingShelter:0,hearth:0,torch:0,hungerFactor:1,wet:false,swimming:false,...o});
const ordinary=s=>needs(s,{hungerFactor:1,hungerDemand:.055,waterDemand:.1});
const finish=s=>{executed(s,{phase:'awake',fresh:false,salt:false,quality:0});validateThermal(s);validateShadow(s);};
test('thermal shadow spends only extra demand after real needs, preserves water, appetite and sleep',()=>{
 const s=setup();ordinary(s);const w=JSON.stringify(s.water),sleep=JSON.stringify(s.sleep),h=s.energy.hunger,reserve=s.energy.reserve;
 observeThermal(s,event());
 assert(s.thermalTotals.shiverDemand>0);close(reserve-s.energy.reserve,s.thermalTotals.shiverDemand);
 assert.equal(JSON.stringify(s.water),w);assert.equal(JSON.stringify(s.sleep),sleep);assert.equal(s.energy.hunger,h);finish(s);
});
test('disabled legacy cold keeps thermal observation but spends nothing',()=>{
 const s=setup();ordinary(s);const b={...s.energy};observeThermal(s,event({coldRate:0}));
 assert.deepEqual(s.energy,b);assert.equal(s.thermalTotals.disabledTicks,1);finish(s);
});
test('real shelter, torch, hearth, wetness and swimming are reported separately',()=>{
 const s=setup();ordinary(s);observeThermal(s,event({carried:.2,torch:.2,buildingShelter:.85,hearth:.35,wet:true,swimming:true}));
 for(const k of ['insulatedTicks','buildingCoverageTicks','hearthTicks','torchTicks','wetTicks','swimTicks'])assert.equal(s.thermalTotals[k],1);finish(s);
});
test('thermal reading must follow ordinary demand and cannot duplicate it',()=>{
 const s=setup();assert.throws(()=>observeThermal(s,event()),/ordinary demand/);ordinary(s);
 observeThermal(s,event());assert.throws(()=>observeThermal(s,event()),/duplicate/);finish(s);
});
test('warm surface with deep deficit remains urgent',()=>{
 const s=setup();s.thermal={discomfort:0,coreDebt:60};ordinary(s);observeThermal(s,event({temperature:.5}));
 assert.equal(s.thermalTotals.urgentCoreLowSurfaceTicks,1);finish(s);
});
