import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function read(arm){
  const report=JSON.parse(readFileSync(arm+'.json','utf8'));
  const exit=Number(readFileSync(arm+'.exit','utf8'));
  assert.equal(report.numTotalTests,7);
  assert.equal(report.numPendingTests,0);
  assert.equal(report.testResults.length,1);
  const rows=report.testResults.flatMap(r=>r.assertionResults).sort((a,b)=>a.fullName.localeCompare(b.fullName));
  assert.equal(rows.length,7);
  assert.equal(new Set(rows.map(r=>r.fullName)).size,7);
  assert(rows.every(r=>['passed','failed'].includes(r.status)));
  return {rows,exit};
}
const a=read('control'),b=read('candidate');
assert.deepEqual(a.rows.map(r=>r.fullName),b.rows.map(r=>r.fullName));
assert.equal(a.exit,1);assert.equal(b.exit,0);
const required=['refuses a recognised poison before stock debit or physiological effects','chooses the acceptable alternative and preserves a fractional ration','respects a starving adult spouse just as a dependent child'];
for(const row of a.rows){
  const red=required.some(name=>row.fullName.endsWith(name));
  assert.equal(row.status,red?'failed':'passed',row.fullName);
  if(red)assert(row.failureMessages.some(m=>m.includes('AssertionError')),row.fullName);
}
assert(b.rows.every(r=>r.status==='passed'));
for(let i=0;i<a.rows.length;i++)console.log(a.rows[i].fullName+' | '+a.rows[i].status+' -> '+b.rows[i].status);
console.log('Exact red/green verified: 3 failed on control, 7/7 passed on candidate');
