import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function read(name){
  const r=JSON.parse(readFileSync(name+'.json','utf8'));
  const tests=r.testResults.flatMap(s=>s.assertionResults).sort((a,b)=>a.fullName.localeCompare(b.fullName));
  assert.equal(r.numTotalTests,6);assert.equal(r.numPendingTests,0);assert.equal(tests.length,6);
  assert.ok(tests.every(t=>['passed','failed'].includes(t.status)));
  return {tests,exit:Number(readFileSync(name+'.exit','utf8'))};
}
const a=read('control'),b=read('candidate');
assert.equal(a.exit,1);assert.equal(b.exit,0);
assert.deepEqual(a.tests.map(t=>t.fullName),b.tests.map(t=>t.fullName));
const required=[
 'leaves every unit beyond the overall carrying limit at the kill site',
 'conserves a fractional remaining carrying slot',
 'can save, reload and collect a bounded share of the same pile without duplicating meat',
 'uses the existing spoilable meat stack when active spoilage is applied'
];
for(const t of a.tests){
 const expected=required.some(n=>t.fullName.endsWith(n))?'failed':'passed';
 assert.equal(t.status,expected,t.fullName);
 if(expected==='failed') assert.ok(t.failureMessages.some(m=>m.includes('AssertionError')),t.fullName);
}
assert.ok(b.tests.every(t=>t.status==='passed'));
for(let i=0;i<a.tests.length;i++)console.log(a.tests[i].fullName+' | '+a.tests[i].status+' -> '+b.tests[i].status);
console.log('HUNT_RED_GREEN 4 expected failures -> 6/6 passed');
