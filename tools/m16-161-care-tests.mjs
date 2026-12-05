import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function read(arm){
  const report=JSON.parse(readFileSync(arm+'.json','utf8'));
  const exit=Number(readFileSync(arm+'.exit','utf8'));
  assert.equal(report.numTotalTests,8);
  assert.equal(report.numPendingTests,0);
  assert.equal(report.testResults.length,1);
  const rows=report.testResults.flatMap(r=>r.assertionResults).sort((a,b)=>a.fullName.localeCompare(b.fullName));
  assert.equal(rows.length,8);
  assert.equal(new Set(rows.map(r=>r.fullName)).size,8);
  assert(rows.every(r=>['passed','failed'].includes(r.status)));
  return {rows,exit};
}
const a=read('control'),b=read('candidate');
assert.deepEqual(a.rows.map(r=>r.fullName),b.rows.map(r=>r.fullName));
assert.equal(a.exit,1);assert.equal(b.exit,0);
const required=['does not score feeding a weaned child from a known poisonous-only pack',
'keeps a remembered starving spouse a fetching motive rather than a false return trip',
'stops a stale autonomous return trip before travel when a ration becomes unacceptable',
'stops a stale autonomous generic food offer before approach and work'];
for(const row of a.rows){
  const red=required.some(name=>row.fullName.endsWith(name));
  assert.equal(row.status,red?'failed':'passed',row.fullName);
  if(red)assert(row.failureMessages.some(m=>m.includes('AssertionError')),row.fullName);
}
assert(b.rows.every(r=>r.status==='passed'));
for(let i=0;i<a.rows.length;i++)console.log(a.rows[i].fullName+' | '+a.rows[i].status+' -> '+b.rows[i].status);
console.log('Exact red/green verified: 4 failed on control, 8/8 passed on candidate');
