import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const results=[];
for(const variant of ['hungry-stocked','hungry-empty','sated-stocked']){
 const read=mode=>JSON.parse(readFileSync(dir+'/'+variant+'-'+mode+'.json','utf8'));
 const a=read('clean'),b=read('observed');
 assert.equal(a.seed,seed);assert.equal(b.seed,seed);
 assert.equal(a.variant,variant);assert.equal(b.variant,variant);
 assert.equal(a.initial,b.initial);assert.equal(a.final,b.final,'Observer changes actual replay');
 assert.deepEqual(a.after,b.after);assert.deepEqual(a.telemetry,b.telemetry);
 assert.equal(b.after.tick-b.before.tick,b.limit);
 assert(b.choiceCount>0,'No actual AI decisions observed');
 const fed=b.meals.filter(m=>m.debit>0&&m.hungerAfter<m.hungerBefore&&
   m.childPackBefore===m.childPackAfter&&m.order===null);
 const status=variant==='hungry-stocked'
   ?(fed.length>0&&b.feedChoices>0?'observed-capability':'not-demonstrated')
   :(b.meals.length===0?'negative-control-held':'unexpected-meal');
 results.push({variant,status,sameBuildParity:true,elapsed:b.limit,choices:b.choiceCount,
  feedChoices:b.feedChoices,meals:b.meals,histogram:b.histogram,
  before:b.before,after:b.after});
}
writeFileSync(dir+'/comparison.json',JSON.stringify({seed,results},null,2)+'\n');
console.log(JSON.stringify({seed,results},null,2));
if(results.some(r=>r.status==='not-demonstrated'||r.status==='unexpected-meal'))console.log('::warning::Feeding capability/control not demonstrated in all conditions; investigate, not an accepted gate');
