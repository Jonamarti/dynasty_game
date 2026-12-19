import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {runScenario,SCENARIOS} from './simcheck.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {techPower} from '../src/sim/knowledge/Tech.ts';

const [arm,file] = process.argv.slice(2);
assert.ok(['parent','candidate'].includes(arm) && file);
const inventory = p=>({bone:p.inventory.count('bone'),sinew:p.inventory.count('sinew'),
  meat:p.inventory.count('meat'),carrying:p.carrying,carryCapacity:p.carryCapacity});
const kills=[];
const execute=ActionSystem.prototype.execute;
ActionSystem.prototype.execute=function(p,ctx){
 if(p.action!=='hunt'||!p.alive)return execute.call(this,p,ctx);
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
 if(arm==='parent'){assert.equal(kills.length,0);assert.equal(bone.skipped,true);}
 else {
  assert.equal(kills.length,3);assert.equal(bone.ok,false);assert.equal(bone.skipped,undefined);
  assert.match(bone.detail,/^3 kills gave 0 of bone and sinew/);
  for(const k of kills){
   assert.equal(k.boneWorking,1);
   assert.equal(k.after.carrying,k.after.carryCapacity);
   assert.equal(k.after.bone,k.before.bone);
   assert.equal(k.after.sinew,k.before.sinew);
   assert.deepEqual(k.drops.map(d=>[d.item,d.count]),[['bone',3],['sinew',2]]);
  }
 }
 const out={arm,checks,kills};
 writeFileSync(file,JSON.stringify(out,null,2)+'\n');
 console.log('HUNTERS_BONE_WITNESS '+JSON.stringify(out));
}finally{ActionSystem.prototype.execute=execute;}
