import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];const read=arm=>JSON.parse(readFileSync(join(dir,arm+'.json'),'utf8')).testResults[0].assertionResults;
const red=read('before'),green=read('after');
assert.equal(red.length,4);assert.equal(green.length,4);
assert.deepEqual(red.map(t=>t.fullName),green.map(t=>t.fullName));
for(let i=0;i<4;i++){assert.equal(green[i].status,'passed');assert.equal(red[i].status,i===0?'failed':'passed');}
assert.match(red[0].failureMessages.join('\n'),/AssertionError/);
const result=red.map((r,i)=>({name:r.fullName,before:r.status,after:green[i].status}));
writeFileSync(join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
console.log('COVERED_WELL_RED_GREEN '+JSON.stringify(result));
