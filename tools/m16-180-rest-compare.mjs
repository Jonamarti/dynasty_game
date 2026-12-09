import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const [name, dir] = process.argv.slice(2);
const read = file => JSON.parse(readFileSync(dir+'/'+file+'.json','utf8'));
if (name === 'focused') {
  const results = arm => read(arm+'-tests').testResults.flatMap(r=>r.assertionResults);
  const control=results('control'), candidate=results('candidate');
  assert.equal(control.length,6); assert.equal(candidate.length,6);
  assert(candidate.every(x=>x.status==='passed'),'Candidate did not pass all six');
  const red=control.filter(x=>x.status==='failed');
  assert(red.length>0,'Control did not fail');
  const forage=red.find(x=>x.title.includes('reproduces the hunger stop'));
  assert(forage && forage.failureMessages.join(' ').includes('rest') &&
    forage.failureMessages.join(' ').includes('forage'),'Missing intended rest/forage red');
  for(const t of red) {
    assert(/reproduces the hunger stop|executes a carried meal|recognises thirst/.test(t.title),
      'Unexpected control failure: '+t.title);
    const msg=t.failureMessages.join(' ');
    assert(msg.includes('rest') && (msg.includes('eat') || msg.includes('forage')), 'Fixture error, not intended red: '+msg);
  }
  console.log(JSON.stringify({red: red.map(t=>t.title), candidateGreen:6}));
  process.exit(0);
}
assert(['band-1','craft'].includes(name));
const data=['control','candidate'].map(arm=>({clean:read(arm+'-clean'),observed:read(arm+'-observed')}));
const length=name==='band-1'?3000:16000;
for (const {clean,observed} of data) {
  assert.equal(clean.name,name); assert.equal(observed.name,name);
  assert.equal(clean.mode,'clean'); assert.equal(observed.mode,'observed');
  assert.equal(clean.runtime,'v22.23.3'); assert.equal(observed.runtime,'v22.23.3');
  assert.equal(clean.completed,length); assert.equal(observed.completed,length);
  assert.equal(observed.steps.length,length);
  assert.deepEqual(clean.initial,observed.initial);
  assert.deepEqual(clean.final,observed.final,'Observer changes canonical final state');
  assert.deepEqual(clean.summary,observed.summary,'Observer changes report/counters');
}
const [a,b]=data.map(x=>x.observed);
assert.deepEqual(a.initial,b.initial,'Initial canonical state differs');
if (name==='band-1') {
  assert.equal(a.final.fingerprint,'beabf6f9','Control is not the historical seed-one replay');
  assert.equal(b.final.fingerprint,'803a1370','Candidate does not reproduce original CI mismatch');
}
const firstDiff=(xs,ys)=>{
  for(let i=0;i<Math.max(xs.length,ys.length);i++)
    if(JSON.stringify(xs[i])!==JSON.stringify(ys[i]))return i;
  return -1;
};
const i=firstDiff(a.decisions,b.decisions), j=firstDiff(a.steps,b.steps);
const describe=x=>({final:x.final, decision:x.decisions[i]??null,
  opportunity:x.opportunities.find(o=>o.index===i)??null,
  firstProjection:x.steps[j]??null, totalOpportunities:x.opportunityCount,
  truncated:x.truncated, restStops:x.stopCounts, firstRestStop:x.stops[0]??null,
  finalSample:x.summary?.samples?.at(-1)??null});
const result={name, exactSameBuildObserverParity:true, identicalInitialCheckpoint:true,
  firstDecisionIndex:i, firstProjectionIndex:j, control:describe(a), candidate:describe(b),
  limitations:'Projection and actual decision/choice-stream observations, not proof of every hidden-state transition or downstream mortality.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
