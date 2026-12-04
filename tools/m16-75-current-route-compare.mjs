import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const read=(arm,mode)=>JSON.parse(readFileSync('evidence/'+arm+'-'+mode+'/poison-route-report.json','utf8'));
const names=['century','millers'], evidence=[];
for(const arm of ['control','candidate']){
  const clean=read(arm,'clean'),observed=read(arm,'observed');
  assert.deepEqual(clean.map(r=>r.summary.scenario),names);
  assert.deepEqual(observed.map(r=>r.summary.scenario),names);
  const logs=readFileSync('evidence/'+arm+'-observed/poison-route.log','utf8').split(/\r?\n/);
  let scenario='';
  const rows=new Map(names.map(name=>[name,[]]));
  for(const line of logs){
    if(line.startsWith('TRACE_SCENARIO '))scenario=line.slice('TRACE_SCENARIO '.length);
    if(rows.has(scenario)&&line.startsWith('KNOWN_POISON_ROUTE ')){
      rows.get(scenario).push(JSON.parse(line.slice('KNOWN_POISON_ROUTE '.length)));
    }
  }
  for(const name of names){
    const c=clean.find(r=>r.summary.scenario===name).summary;
    const o=observed.find(r=>r.summary.scenario===name).summary;
    assert.equal(c.arm,arm);assert.equal(o.arm,arm);
    assert.equal(c.mode,'clean');assert.equal(o.mode,'observed');
    assert.equal(c.reportSha256,o.reportSha256,arm+': observer changed full normalized report for '+name);
    assert.equal(c.wise,o.wise);assert.equal(c.unwise,o.unwise);
    assert.equal(rows.get(name).length,c.wise,arm+': missing known-poison consumption events');
    for(const row of rows.get(name)) assert(row.amount>0);
    const record={arm,scenario:name,summary:c,rows:rows.get(name)};
    evidence.push(record);
    console.log('VERIFIED_WITHDRAWAL_ROUTE '+JSON.stringify(record));
  }
}
writeFileSync('current-withdrawal-route.json',JSON.stringify(evidence,null,2)+'\n');
console.log('Full normalized report parity verified within each exact build; hill and belonging counts are outcome observations, not causal proof. No reference changes.');
