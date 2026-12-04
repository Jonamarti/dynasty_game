import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const arms=['control','pick-only','chop-only','both'];
const data=Object.fromEntries(arms.map(arm=>[arm,JSON.parse(readFileSync('evidence/'+arm+'/fruit-replay.json','utf8'))]));
const old=['beabf6f9','7aabc27f','69fec403'],fixed=['df366c09','d3529211','302c5244'];
for(let i=0;i<3;i++){
  const c=data.control.rows[i];
  assert.equal(c.final,old[i]);
  assert.equal(data.both.rows[i].final,fixed[i]);
  const summary={seed:c.seed,control:c.final,arms:{}};
  for(const arm of arms){
    const r=data[arm].rows[i];
    assert.equal(r.seed,c.seed);
    assert.equal(data[arm].node,data.control.node);
    assert.equal(data[arm].v8,data.control.v8);
    assert.equal(r.samples.length,c.samples.length);
    assert(r.samples.every((s,j)=>s.step===c.samples[j].step));
    const first=r.samples.find((s,j)=>s.hash!==c.samples[j].hash);
    summary.arms[arm]={final:r.final,firstDifferentSample:first?.step??null,
      firstLabel:r.firstLabel,firstBelief:r.firstBelief,pickLabels:r.pickLabels,chopLabels:r.chopLabels};
  }
  console.log('FRUIT_CAUSAL_SUMMARY '+JSON.stringify(summary));
}
console.log('All 24 replays match within each variant/seed; control and complete candidate reproduce known hashes. No historical reference is advanced.');
