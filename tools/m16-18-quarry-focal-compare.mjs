import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const before=read('red').testResults[0].assertionResults,after=read('green').testResults[0].assertionResults;
assert.equal(before.length,4);assert.equal(after.length,4);
assert.deepEqual(before.map(x=>x.fullName),after.map(x=>x.fullName));
for(let i=0;i<4;i++){assert.equal(after[i].status,'passed');assert.equal(before[i].status,i<2?'failed':'passed');
 if(i<2)assert.match(before[i].failureMessages.join('\n'),/AssertionError/);}
console.log('QUARRY_FOCAL_RED_GREEN '+JSON.stringify(before.map((x,i)=>({name:x.fullName,before:x.status,after:after[i].status}))));
