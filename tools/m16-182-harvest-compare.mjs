import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const results=[];
for(const variant of ['ripe','unripe','ripe-no-knowledge']){
 const read=mode=>JSON.parse(readFileSync(dir+'/'+variant+'-'+mode+'.json','utf8'));
 const a=read('clean'),b=read('observed');
 assert.equal(a.seed,seed);assert.equal(b.seed,seed);
 assert.equal(a.variant,variant);assert.equal(b.variant,variant);
 assert.equal(a.initial,b.initial);assert.equal(a.final,b.final,'Observer changes actual replay');
 assert.deepEqual(a.after,b.after);assert.deepEqual(a.telemetry,b.telemetry);
 assert(b.choiceCount>0,'No actual AI decisions observed');
 const harvested=b.after.crop.harvests>0;
 if(harvested){
  assert.equal(b.effects.length,1,'Missing real harvest transaction');
  const e=b.effects[0];
  assert.equal(e.order,null);assert(b.reapChoices>0,'Missing autonomous reap choice');
  assert(e.yielded>0,'No physical yield');
  assert.equal(e.carried,Math.min(e.room,e.yielded),'Carried amount violates capacity');
  assert.equal(e.ground,e.yielded-e.carried,'Overflow lost or duplicated');
  assert.equal(e.total,e.yielded,'Harvest does not conserve output');
  assert(e.nutrientAfter<e.nutrientBefore,'No soil cost');
 }
 results.push({variant,status:variant==='unripe'?
  (harvested?'unexpected-harvest':'negative-control-held'):
  (harvested?'observed-capability':'not-demonstrated'),
  sameBuildParity:true,elapsed:b.after.tick,choices:b.choiceCount,reapChoices:b.reapChoices,
  effects:b.effects,histogram:b.histogram,after:b.after});
}
writeFileSync(dir+'/comparison.json',JSON.stringify({seed,results},null,2)+'\n');
console.log(JSON.stringify({seed,results},null,2));
if(results.some(r=>r.status==='not-demonstrated'||r.status==='unexpected-harvest'))
 console.log('::warning::Harvest capability not demonstrated in all conditions; investigate, not an accepted gate');
