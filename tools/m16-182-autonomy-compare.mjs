import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const variants=['eligible','no-seed','no-knowledge'];
const results=[];
for(const variant of variants){
 const read=mode=>JSON.parse(readFileSync(dir+'/'+variant+'-'+mode+'.json','utf8'));
 const a=read('clean'),b=read('observed');
 assert.equal(a.seed,seed);assert.equal(b.seed,seed);
 assert.equal(a.variant,variant);assert.equal(b.variant,variant);
 assert.equal(a.initial,b.initial);assert.equal(a.final,b.final,'Observer changes actual replay');
 assert.deepEqual(a.after,b.after);assert.deepEqual(a.telemetry,b.telemetry);
 assert(b.choiceCount>0,'No actual AI decisions observed');
 const sown=b.after.crop.stage!=='fallow';
 if(sown){
   assert.equal(b.effects.length,1,'Missing real sow transaction');
   assert.equal(b.effects[0].seedDebit,4,'Seed not conserved at sowing');
   assert.equal(b.effects[0].order,null,'Ordered action is not autonomous');
   assert(b.effects[0].soilAfter<b.effects[0].soilBefore,'Missing physical tilling effect');
   assert(b.sowChoices>0,'No unrestricted autonomous sow choice observed');
 }
 results.push({variant,status:variant==='eligible'?(sown?'observed-capability':'not-demonstrated'):
    (!sown?'negative-control-held':'unexpected-sowing'),
    sameBuildParity:true,elapsed:b.after.tick,choices:b.choiceCount,sowChoices:b.sowChoices,
    workTicks:b.workTicks,histogram:b.histogram,effects:b.effects,after:b.after});
}
writeFileSync(dir+'/comparison.json',JSON.stringify({seed,results},null,2)+'\n');
console.log(JSON.stringify({seed,results},null,2));
// This is a diagnostic workflow, not an acceptance gate. Never report a
// missing positive opportunity/behavior as a pass; preserve actual findings.
if(results.some(r=>r.status==='unexpected-sowing'||r.status==='not-demonstrated'))console.log('::warning::Isolated capability not yet demonstrated in all conditions');
