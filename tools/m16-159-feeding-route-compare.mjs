import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const read=(arm,mode)=>JSON.parse(readFileSync('evidence/'+arm+'-'+mode+'/poison-route-report.json','utf8'));
const names=['century','millers'], evidence=[];
const anchorHashes={century:'5887a2d230c36399288dff9e954afeab5d33cdcee003ffa1835a183a7987d7fc',millers:'b4ff2656b3b92356033bbe2d75550bbdd42b4489a8b7a10e8d420c13e88299ad'};
for(const arm of ['control','candidate']){
  const clean=read(arm,'clean'),observed=read(arm,'observed');
  assert.deepEqual(clean.map(r=>r.summary.scenario),names);
  assert.deepEqual(observed.map(r=>r.summary.scenario),names);
  const logs=readFileSync('evidence/'+arm+'-observed/poison-route.log','utf8').split(/\r?\n/);
  let scenario='';
  const rows=new Map(names.map(name=>[name,[]]));
  const offers=new Map(names.map(name=>[name,[]]));
  for(const line of logs){
    if(line.startsWith('TRACE_SCENARIO '))scenario=line.slice('TRACE_SCENARIO '.length);
    if(rows.has(scenario)&&line.startsWith('KNOWN_POISON_ROUTE ')){
      rows.get(scenario).push(JSON.parse(line.slice('KNOWN_POISON_ROUTE '.length)));
    }
    if(offers.has(scenario)&&line.startsWith('FEEDING_OFFER ')){
      offers.get(scenario).push(JSON.parse(line.slice('FEEDING_OFFER '.length)));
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
    if(arm==='control')assert.equal(c.reportSha256,anchorHashes[name],'unpatched #88 must reproduce previous verified report');
    const meals=rows.get(name), seen=offers.get(name);
    const direct=meals.filter(row=>row.stack.some(line=>line.includes('ActionSystem.doGive'))).length;
    if(arm==='candidate'){
      assert.equal(direct,0,'known poison still administered by doGive');
      assert(seen.every(row=>row.chosen!=='toxic_berries'),'known poison selected at feeding encounter');
    }
    const record={arm,scenario:name,summary:c,rows:meals,offers:seen,
      directPoisonMeals:direct,offerCount:seen.length,
      refused:seen.filter(r=>r.chosen===null).length,
      poisonChosen:seen.filter(r=>r.chosen==='toxic_berries').length,
      alternativeChosen:seen.filter(r=>r.chosen!==null&&r.chosen!=='toxic_berries').length};
    evidence.push(record);
    const {offers:allOffers,...summary}=record;
    console.log('VERIFIED_FEEDING_ROUTE '+JSON.stringify(summary));
  }
}
writeFileSync('current-feeding-route.json',JSON.stringify(evidence,null,2)+'\n');
console.log('Full normalized report parity verified within each policy; control reproduces #88 exactly. Counts are completed encounters, not unique people or guaranteed refusals caused by the new filter. Other poison routes and adverse survival outcomes remain visible. No reference changes.');
