import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { Person } from '../src/sim/entities/Person.ts';
import { RNG } from '../src/sim/core/RNG.ts';
import { TimeManager } from '../src/sim/core/TimeManager.ts';
import { makeConfig } from '../src/sim/core/Config.ts';
import { Building, BUILDINGS } from '../src/sim/entities/Building.ts';
import { NeedsSystem } from '../src/sim/systems/NeedsSystem.ts';
import { coversShelter } from '../src/sim/ai/Occupancy.ts';
import { warmthFrom } from '../src/sim/knowledge/Tech.ts';
const cfg=makeConfig({needs:{hungerRate:0,thirstRate:0,fatigueRate:0,recoveryRate:0}});
class FixedWeather extends TimeManager {
 constructor(readonly fixed:number){super(cfg.time);}
 override get temperature(){return this.fixed;}
}
const results=[];
for(const temperature of [-1,-0.5,0.5]){
 for(const id of ['outdoors','windbreak','lean_to','mud_hut']){
  const p=new Person('Thermal fixture',10,10,0,new RNG('fixed-cold'));
  const time=new FixedWeather(temperature), needs=new NeedsSystem(cfg.needs);
  const buildings:Building[]=[];
  if(id!=='outdoors'){
   const b=new Building(BUILDINGS[id]!,10,10,p.bandId);
   b.complete=true;b.durability=b.def.workTicks;
   p.x=b.centerX;p.y=b.centerY;assert.ok(coversShelter(b,p),'fixture not covered '+id);buildings.push(b);
  }
  assert.equal(warmthFrom(p),0,'fixture has clothing or flame');
  p.action='shelter';p.needs.cold=50;
  let dayCold:number|null=null,below8:number|null=null,firstDamage:number|null=null;
  const dt=cfg.time.ticksPerDay;
  for(let step=1;step<=40*dt&&p.alive;step++){
   time.advance();needs.update([p],time,buildings);
   if(step===dt)dayCold=p.needs.cold;
   if(p.health<100&&firstDamage===null)firstDamage=step;
   if(p.needs.cold<8&&below8===null)below8=step;
   if(dayCold!==null&&below8!==null)break;
  }
  const insulation=buildings[0]?.def.shelter??0;
  const expected=Math.max(0,Math.min(100,50+dt*cfg.needs.coldRate*(Math.max(0,-temperature)*(1-insulation)-Math.max(0,temperature)*2-insulation*0.8)));
  assert.ok(dayCold!==null&&Math.abs(dayCold-expected)<1e-7,id+' actual first-day cold disagrees');
  const result={temperature,id,insulation,initialCold:50,dayCold,below8Ticks:below8,
   below8Days:below8===null?null:below8/dt,firstDamageTicks:firstDamage,alive:p.alive,finalCold:p.needs.cold};
  results.push(result);console.log('CURRENT_THERMAL '+JSON.stringify(result));
 }
}
writeFileSync('current-thermal.json',JSON.stringify(results,null,2));
