import assert from 'node:assert/strict';
import { Person } from '../src/sim/entities/Person.ts';
import { RNG } from '../src/sim/core/RNG.ts';
import { TimeManager } from '../src/sim/core/TimeManager.ts';
import { makeConfig } from '../src/sim/core/Config.ts';
import { NeedsSystem } from '../src/sim/systems/NeedsSystem.ts';
import { Building, BUILDINGS } from '../src/sim/entities/Building.ts';
import { SpatialHash } from '../src/sim/core/SpatialHash.ts';
import { beginBodyEnergyLab,endBodyEnergyLab,bodyEnergyLabRows } from '../src/sim/core/BodyEnergyLab.ts';
import { beginThermalLab,endThermalLab,thermalLabRows } from '../src/sim/core/ThermalLab.ts';
const cfg=makeConfig({needs:{recoveryRate:0}});
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
class FixedWeather extends TimeManager{constructor(readonly fixed:number){super(cfg.time);}override get temperature(){return this.fixed;}}
function trial(options:{temp:number;ticks:number;reserveDays:number;cold?:number;debt?:number;hut?:boolean;fire?:boolean;wet?:boolean}){
 const p=new Person('Adult',10,10,0,new RNG('thermal-fixture'));p.action='shelter';p.needs.cold=options.cold??0;
 if(options.wet)p.wet=20;
 const buildings:Building[]=[];const hash=new SpatialHash<Building>();
 if(options.hut){const b=new Building(BUILDINGS.mud_hut!,10,10,p.bandId);b.complete=true;b.durability=b.def.workTicks;p.x=b.centerX;p.y=b.centerY;buildings.push(b);hash.insert(b);}
 if(options.fire){const b=new Building(BUILDINGS.hearth!,p.x-.5,p.y-.5,p.bandId);b.complete=true;b.durability=b.def.workTicks;buildings.push(b);hash.insert(b);}
 const time=new FixedWeather(options.temp),needs=new NeedsSystem(cfg.needs);
 beginBodyEnergyLab([p],{ticksPerDay:cfg.time.ticksPerDay,hungerRate:cfg.needs.hungerRate,criticalDamage:cfg.needs.criticalDamage,reserveDays:options.reserveDays});
 beginThermalLab([p],cfg.time.ticksPerDay,options.debt??0);
 try{
  for(let n=0;n<options.ticks;n++){time.advance();needs.update([p],time,buildings,hash);}
  const thermal=thermalLabRows()[0]!,energy=bodyEnergyLabRows()[0]!;
  assert.ok(energy.accountingError<1e-7);assert.ok(energy.shiverDemand<=energy.drawn+1e-7);
  const result={cold:p.needs.cold,hunger:p.needs.hunger,thirst:p.needs.thirst,health:p.health,thermal,energy};
  console.log('THERMAL_ACTUAL '+JSON.stringify(result));return result;
 }finally{endThermalLab();endBodyEnergyLab();}
}
const mild=trial({temp:.5,ticks:2,reserveDays:5,cold:50});
assert.ok(mild.cold<8);close(mild.thermal.coreDebt,0);close(mild.energy.shiverDemand,0);
const severe=trial({temp:-1,ticks:3,reserveDays:5,cold:90,debt:60,hut:true,fire:true});
assert.ok(severe.thermal.discomfort<8);assert.ok(severe.thermal.coreDebt>50);assert.ok(severe.cold>50);close(severe.health,100);
const warm=trial({temp:-1,ticks:160,reserveDays:5,cold:90,debt:60,hut:true,fire:true});
assert.ok(warm.cold<8);close(warm.thermal.coreDebt,0);
const fed=trial({temp:-.6,ticks:1,reserveDays:5});
const depleted=trial({temp:-.6,ticks:1,reserveDays:0});
close(fed.thermal.coreDebt,0);assert.ok(depleted.thermal.coreDebt>0);assert.ok(fed.energy.shiverDemand>0);close(depleted.energy.shiverDemand,0);
close(fed.energy.demand,cfg.needs.hungerRate+fed.energy.shiverDemand);
close(fed.thirst,depleted.thirst);close(fed.hunger,depleted.hunger);
const exposed=trial({temp:-1,ticks:1,reserveDays:0,debt:76});
assert.ok(exposed.health<100);assert.ok(exposed.thermal.coreDebt>76);
const wet=trial({temp:-.6,ticks:1,reserveDays:5,wet:true});
assert.ok(wet.thermal.coreDebt>fed.thermal.coreDebt);
console.log('Actual thermal + energy ledger contracts passed');
