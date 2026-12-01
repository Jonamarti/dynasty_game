import assert from 'node:assert/strict';
import { Person } from '../src/sim/entities/Person.ts';
import { RNG } from '../src/sim/core/RNG.ts';
import { TimeManager } from '../src/sim/core/TimeManager.ts';
import { makeConfig } from '../src/sim/core/Config.ts';
import { NeedsSystem } from '../src/sim/systems/NeedsSystem.ts';
import { consumeFood, consumeFoodAtSource } from '../src/sim/core/Macros.ts';
import { beginBodyEnergyLab,endBodyEnergyLab,bodyEnergyLabRows } from '../src/sim/core/BodyEnergyLab.ts';
const config=makeConfig({needs:{thirstRate:0,coldRate:0,recoveryRate:0}});
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
function person(){return new Person('Adult',10,10,0,new RNG('adult-fixture'));}
function start(p:Person,days=5){beginBodyEnergyLab([p],{ticksPerDay:config.time.ticksPerDay,hungerRate:config.needs.hungerRate,criticalDamage:config.needs.criticalDamage,reserveDays:days});}
function step(p:Person,ticks:number){const time=new TimeManager(config.time),needs=new NeedsSystem(config.needs);for(let n=0;n<ticks;n++){time.advance();needs.update([p],time);}}
const old=person();old.needs.hunger=70;step(old,480);
const candidate=person();candidate.needs.hunger=70;start(candidate);
try{
  step(candidate,480);close(candidate.needs.hunger,old.needs.hunger);
  assert.ok(old.health<90);close(candidate.health,100);
  close(bodyEnergyLabRows()[0]!.reserveDays,3);
  console.log('ACTUAL_FASTING '+JSON.stringify({controlHealth:old.health,candidateHealth:candidate.health,hunger:candidate.needs.hunger,reserveDays:bodyEnergyLabRows()[0]!.reserveDays}));
}finally{endBodyEnergyLab();}
const p=person();start(p);
try{
  p.inventory.add('berries',0.25);
  assert.equal(consumeFood(p,'berries'),true);close(p.inventory.count('berries'),0);
  assert.equal(consumeFoodAtSource(p,'berries',0,true,undefined,false,0.25),true);
  assert.equal(consumeFoodAtSource(p,'berries',0,true,undefined,false,0),false);
  close(bodyEnergyLabRows()[0]!.intake,7);
  const controlledRisk=new RNG('illness-fixture');controlledRisk.next=()=>0;
  assert.equal(consumeFoodAtSource(p,'meat',0,true,controlledRisk),true);
  assert.ok(p.conditions.some(c=>c.kind==='poisoning'));
  close(bodyEnergyLabRows()[0]!.intake,7);
  close(bodyEnergyLabRows()[0]!.reserve,73);
  console.log('ACTUAL_INTAKE '+JSON.stringify(bodyEnergyLabRows()[0]));
}finally{endBodyEnergyLab();}
const thirsty=person();thirsty.needs.thirst=90;start(thirsty);
try{step(thirsty,10);close(thirsty.health,99.4);close(bodyEnergyLabRows()[0]!.damage,0);}
finally{endBodyEnergyLab();}
const empty=person();start(empty,0);
try{step(empty,240);close(empty.health,100);step(empty,240);close(empty.health,85.6);close(bodyEnergyLabRows()[0]!.damage,14.4);}
finally{endBodyEnergyLab();}
console.log('Actual NeedsSystem and Macros fixture contracts passed');
