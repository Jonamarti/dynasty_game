import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
assert(dir);
function results(name) {
  const report = JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'));
  assert.equal(report.testResults.length, 1, name + ' exact suite');
  const tests = report.testResults[0].assertionResults;
  assert.equal(tests.length, 8, name + ' all eight cases ran');
  assert.equal(new Set(tests.map(t => t.fullName)).size, 8);
  return new Map(tests.map(t => [t.fullName, t]));
}
const red = results('baseline'), green = results('candidate');
assert.deepEqual([...green.keys()], [...red.keys()]);
const approaches = [...red.keys()].filter(name => /approaches (bed|bedding) from /.test(name));
const autonomous = [...red.keys()].filter(name => /lets an NPC choose sleep and reach its /.test(name));
assert.equal(approaches.length, 4);
assert.equal(autonomous.length, 2);
for (const [name, t] of green) assert.equal(t.status, 'passed', name + ' candidate');
for (const name of [...approaches, ...autonomous]) {
  const t = red.get(name);
  assert.equal(t.status, 'failed', name + ' baseline must reproduce');
  const reason = t.failureMessages.join('\n');
  // A failure before actual movement/physical recovery is not a red witness.
  assert(/tillRest/.test(reason), name + ' must fail in actual recovery witness: ' + reason);
  assert(/greater than 0|less than or equal to 0\.3|less than 80/.test(reason),
    name + ' failure must be the physical contract: ' + reason);
}
const negative = [...red.keys()].find(name => name.includes('a real attack wakes'));
assert(negative);
assert.equal(red.get(negative).status, 'passed', 'existing negative control on master');
const result = { baseline: 'e586698a3603e564c7c3749a5d61d9d6b5b04841', candidate: '4d7d77619de2a643d912442a6b1da7f1a8128022', orderedRedGreen: 4, autonomousRestrictedRedGreen: 2,
  candidatePassed: 8, results: [...red].map(([name,t]) => ({ name, baseline:t.status,candidate:green.get(name).status })) };
writeFileSync(join(dir,'summary.json'), JSON.stringify(result,null,2)+'\n');
console.log('SLEEP_RED_GREEN '+JSON.stringify(result));
