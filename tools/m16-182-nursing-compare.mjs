import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const results=[];
for(const variant of ['hungry','thirsty','sated-short','recurring']){
 const read=mode=>JSON.parse(readFileSync(dir+'/'+variant+'-'+mode+'.json','utf8'));
 const a=read('clean'),b=read('observed');
 assert.equal(a.seed,seed);assert.equal(b.seed,seed);
 assert.equal(a.variant,variant);assert.equal(b.variant,variant);
 assert.equal(a.initial,b.initial);assert.equal(a.final,b.final,'Observer changes actual replay');
 assert.deepEqual(a.after,b.after);assert.deepEqual(a.telemetry,b.telemetry);
 assert.equal(a.cryTicks,b.cryTicks);assert.equal(a.maxHunger,b.maxHunger);assert.equal(a.maxThirst,b.maxThirst);
 assert.equal(b.after.tick-b.before.tick,b.limit);
 assert.equal(b.sessions.length,b.sessionCount);
 assert(b.choiceCount>0,'No actual AI decisions observed');
 for(const m of b.sessions){
  assert.equal(m.actor,b.motherId);assert.equal(m.target,b.childId);assert.equal(m.action,'nurse');assert.equal(m.order,null);
  assert(m.cry>0,'Nursed an infant without a cry');
  assert.equal(m.hungerAfter,0);assert.equal(m.thirstAfter,0);
  assert.equal(m.maternalHungerBefore,m.maternalHungerAfter,'Milk should cost maternal hunger rate, not per-feed charge');
  assert.deepEqual(m.childPack,[]);
 }
 const child=b.after.people.find(p=>p.id===b.childId);
 assert(child.alive);assert.deepEqual(child.inventory,[]);
 const hungry=b.sessions.some(m=>m.hungerBefore>=b.hungerThreshold);
 const thirsty=b.sessions.some(m=>m.thirstBefore>=b.thirstThreshold&&m.hungerBefore<b.hungerThreshold);
 let status;
 if(variant==='sated-short')status=b.sessions.length===0&&b.cryTicks===0?'negative-control-held':'unexpected-outcome';
 else if(variant==='hungry')status=hungry&&b.nurseChoices>0?'observed-capability':'not-demonstrated';
 else if(variant==='thirsty')status=thirsty&&b.nurseChoices>0?'observed-capability':'not-demonstrated';
 else status=b.sessions.length>=2&&b.nurseChoices>0?'recurrent-capability':'not-demonstrated';
 results.push({variant,status,sameBuildParity:true,elapsed:b.limit,sessions:b.sessions,
  nurseChoices:b.nurseChoices,cryTicks:b.cryTicks,maxHunger:b.maxHunger,maxThirst:b.maxThirst,
  mother:b.after.people[0],father:b.after.people[1],child});
}
writeFileSync(dir+'/comparison.json',JSON.stringify({seed,results},null,2)+'\n');
console.log(JSON.stringify({seed,results},null,2));
if(results.some(r=>['not-demonstrated','unexpected-outcome'].includes(r.status)))
 console.log('::warning::Nursing capability/control not demonstrated in all conditions; diagnostic, not accepted gate');
