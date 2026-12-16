import test from 'node:test';
import assert from 'node:assert/strict';
import {createShadow,needs,meal,poisonLoss,executed,validateShadow,close} from './m16-229-shadow-ledger.mjs';
const start=()=>createShadow({hunger:80,thirst:60,ticksPerDay:240,hungerRate:0.055});
const tick=s=>needs(s,{hungerFactor:1,hungerDemand:0.055,waterDemand:0.08});
const eat=(s,outcome,amount=0.25)=>meal(s,{outcome,amount,nutrition:14*amount,water:6*amount});
test('actual fractional debit and fresh drink credit the proxy, not the appetite delta',()=>{
 const s=start();tick(s);eat(s,'no_modelled_risk');executed(s,{phase:'awake',fresh:true,salt:false,quality:0});
 close(s.totals.energyCredit,3.5);close(s.totals.waterCredit,7.5);validateShadow(s);
});
test('poisoned and unassessed meals record uncertain nutrition and water, not free reserves',()=>{
 const s=start();tick(s);eat(s,'poisoning_event');eat(s,'unassessed');poisonLoss(s,{waterDemand:10,hungerPressure:4});
 executed(s,{phase:'awake',fresh:false,salt:false,quality:0});
 close(s.totals.energyCredit,0);close(s.totals.energyUnknown,7);close(s.totals.waterUnknown,3);close(s.totals.poisonHungerPressure,4);validateShadow(s);
});
test('salt is a loss proxy not a freshwater credit',()=>{
 const s=start();tick(s);executed(s,{phase:'awake',fresh:false,salt:true,quality:0});
 close(s.totals.waterDemand,4.08);close(s.totals.waterCredit,0);validateShadow(s);
});
test('actual sleep repays debt regardless of old fatigue; missing execution is not invented',()=>{
 const s=start();tick(s);executed(s,{phase:'awake',fresh:false,salt:false,quality:0});
 tick(s);executed(s,{phase:'sleep',fresh:false,salt:false,quality:1.3});
 tick(s);s.totals.unknownPhaseTicks++;close(s.sleep.sleepDebt,0);close(s.totals.qualitySum,1.3);validateShadow(s);
});
test('actual rest remains awake but recovers effort',()=>{
 const s=start();tick(s);executed(s,{phase:'awake',fresh:false,salt:false,quality:0});
 tick(s);executed(s,{phase:'rest',fresh:false,salt:false,quality:0});
 close(s.sleep.sleepDebt,0.2);close(s.sleep.effortFatigue,0);validateShadow(s);
});
test('balance fails closed for an unaccounted observed interval',()=>{
 const s=start();tick(s);assert.throws(()=>validateShadow(s));s.totals.unknownPhaseTicks++;validateShadow(s);
});
