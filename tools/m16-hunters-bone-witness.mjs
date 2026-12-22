import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {runScenario,SCENARIOS} from './simcheck.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {techPower} from '../src/sim/knowledge/Tech.ts';

const [arm,file] = process.argv.slice(2);
assert.ok(['parent','candidate','combined'].includes(arm) && file);
const inventory = p=>({bone:p.inventory.count('bone'),sinew:p.inventory.count('sinew'),
  meat:p.inventory.count('meat'),carrying:p.carrying,carryCapacity:p.carryCapacity});
const kills=[], transfers=[];
const execute=ActionSystem.prototype.execute;
ActionSystem.prototype.execute=function(p,ctx){
 if(!p.alive)return execute.call(this,p,ctx);
 if(p.action!=='hunt'){
  if(p.action!=='pickup'&&p.action!=='craft')return execute.call(this,p,ctx);
  const action=p.action, item=p.targetItemId, pile=p.targetPileId;
  const before=inventory(p), needleBefore=p.inventory.count('needle');
  const r=execute.call(this,p,ctx);
  const after=inventory(p), needleAfter=p.inventory.count('needle');
  if(before.bone!==after.bone||before.sinew!==after.sinew||needleBefore!==needleAfter)
   transfers.push({tick:ctx.tick,actor:p.id,action,item,pile,before,after,needleBefore,needleAfter});
  return r;
 }
 const animal=ctx.animalsById.get(p.targetAnimalId);
 const beforeCount=telemetry.get('hunt_killed');
 const before=inventory(p), boneWorking=techPower(p,'bone_working'), drops=[];
 const drop=ctx.dropAt;
 ctx.dropAt=(x,y,item,count,...args)=>{
  if(item==='bone'||item==='sinew')drops.push({x,y,item,count});
  return drop.call(ctx,x,y,item,count,...args);
 };
 let r;
 try { r=execute.call(this,p,ctx); }
 finally { ctx.dropAt=drop; }
 if(telemetry.get('hunt_killed')>beforeCount) {
  assert.ok(animal);
  kills.push({tick:ctx.tick,actor:p.id,animal:animal.id,species:animal.species,
    age:p.age,boneWorking,before,after:inventory(p),drops});
 }
 return r;
};
try {
 const result=runScenario(SCENARIOS.hunters);
 const checks=result.checks.filter(row=>['kills-are-butchered-for-bone','people-act-on-what-they-know'].includes(row.id));
 const bone=checks.find(x=>x.id==='kills-are-butchered-for-bone');
 assert.equal(kills.length,result.telemetry.hunt_killed??0);
 const out={arm,steps:result.stepsSimulated,checks,kills,transfers,
  materials:Object.fromEntries(Object.entries(result.telemetry).filter(([k])=>/bone|sinew|needle|hunt_killed/.test(k)))};
 writeFileSync(file,JSON.stringify(out,null,2)+'\n');
 console.log('HUNTERS_BONE_WITNESS '+JSON.stringify(out));
}finally{ActionSystem.prototype.execute=execute;}
