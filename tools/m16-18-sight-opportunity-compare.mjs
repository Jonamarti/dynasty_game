import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [name,dir]=process.argv.slice(2);
const read=mode=>JSON.parse(readFileSync(join(dir,mode+'.json'),'utf8'));
const before=read('before'),after=read('after');
assert.equal(before.name,name);assert.equal(after.name,name);assert.equal(before.steps,after.steps);
assert.equal(before.counts.actualSightings,name==='stewards'?0:49,'reproduce previous sighting count');
assert.equal(after.counts.actualSightings,name==='stewards'?134:0,'reproduce candidate sighting count');
assert.equal(before.counts.actualBeyond,0);assert.equal(after.counts.actualBeyond,0);
const classify=r=>{
 const c=r.counts;
 if(c.rangeMismatchPasses||c.indexedMismatchPasses||c.actualBeyond!==c.expectedBeyond)return 'instrumented geometry/index/sighting discrepancy';
 if(c.eligibleBeyondBareWithEffectiveRadius===0)return 'no eligible stranger within extended effective sight';
 return 'eligible beyond-base opportunity observed';
};
const result={name,before:{hill:before.hill,counts:before.counts,classification:classify(before)},
 after:{hill:after.hill,counts:after.counts,classification:classify(after)}};
writeFileSync(join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
console.log('SIGHT_OPPORTUNITY_COMPARISON '+JSON.stringify(result));
// This laboratory reports the existing matrix verdict unchanged; it does not waive it.
