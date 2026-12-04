import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const readArm = (name) => {
  const report = JSON.parse(readFileSync(name+'.json','utf8'));
  const exit = Number(readFileSync(name+'.exit','utf8'));
  assert.equal(report.numTotalTests,15,name+' test count');
  assert.equal(report.numPendingTests,0,name+' pending');
  assert.equal(report.testResults.length,2,name+' suite count');
  const results = report.testResults.flatMap(s=>s.assertionResults);
  assert.equal(results.length,15,name+' assertion count');
  assert.ok(results.every(t=>['passed','failed'].includes(t.status)),name+' invalid test status');
  assert.equal(new Set(results.map(t=>t.fullName)).size,15,name+' duplicate test names');
  return {exit,results:results.sort((a,b)=>a.fullName.localeCompare(b.fullName))};
};
const a=readArm('control'),b=readArm('candidate');
assert.deepEqual(a.results.map(t=>t.fullName),b.results.map(t=>t.fullName));
assert.equal(a.exit,1);
assert.equal(b.exit,0);
const requiredRed = [
  'limits the whole batch by the item-specific capacity',
  'counts earlier accepted units against overall capacity',
  'does not round a fractional stack up to an entire unit',
  'uses the remaining fractional room instead of losing it',
  'withdraws a fractional food stack without creating any units',
  'keeps the rest on the shelf when there is only fractional room',
  'conserves all product stacks during an unspecified pen round',
  'does not debit a named container requested as half a unit',
];
for (const name of requiredRed) {
  const test = a.results.find(t=>t.fullName.endsWith(name));
  assert.ok(test,name+' missing');
  assert.equal(test.status,'failed',name+' not reproduced');
  assert.ok(test.failureMessages?.some(m=>m.includes('AssertionError')),name+' failed for unexpected reason');
}
assert.ok(a.results.filter(t=>t.status==='failed').every(t=>t.failureMessages?.some(m=>m.includes('AssertionError'))),'unexpected error rather than red assertion');
assert.ok(b.results.every(t=>t.status==='passed'),'candidate failure');
for(let i=0;i<a.results.length;i++) console.log(a.results[i].fullName+' | '+a.results[i].status+' -> '+b.results[i].status);
console.log('Exact red/green verified: '+a.results.filter(t=>t.status==='failed').length+' failed on control, 15/15 passed on candidate');
