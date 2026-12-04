import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const expected={
  control:{century:'5887a2d230c36399288dff9e954afeab5d33cdcee003ffa1835a183a7987d7fc',millers:'b4ff2656b3b92356033bbe2d75550bbdd42b4489a8b7a10e8d420c13e88299ad'},
  candidate:{century:'d56a1d79301f904499a80f32ce5da8f247be69cda4187730775a113da285f19e',millers:'40eea8fa801398df1505ce1caf07aeeeb204a00bee886f6de15a244043728cd8'}
};
const result=[];
for(const arm of ['control','candidate']){
  const rows=JSON.parse(readFileSync('evidence/'+arm+'-observed/poison-route-report.json','utf8'));
  assert.deepEqual(rows.map(r=>r.summary.scenario),['century','millers']);
  for(const {summary:s,audit:a} of rows){
    assert.equal(s.arm,arm);
    assert.equal(s.reportSha256,expected[arm][s.scenario],'audit changed normalized report');
    const h=a.hill;
    assert.equal(h.actualSeen,s.hillSightings);
    assert.equal(h.actualBeyondBare,s.beyondBase);
    assert(h.nominalAnnulusHidden<=h.nominalAnnulusPairs);
    assert(h.addedByHeightAtCurrentMultiplier<=h.actualSeen);
    for(const m of Object.values(a.mood)){
      assert.equal(m.decisions,m.noNeighbours+m.cooldown+m.noFreshCompanion+m.companion);
      assert.equal(m.belongingPositive,m.companyMasksBelonging+m.belongingAboveCompany);
      assert(m.chosenTalk<=m.decisionOffered&&m.decisionOffered<=m.allowedOffered&&m.allowedOffered<=m.finalOffered&&m.finalOffered<=m.rawOffered);
      assert(m.otherHigherScore<=m.otherChosen);
      assert(m.positiveContributionOffered<=m.rawOffered&&m.positiveContributionChosen<=m.chosenTalk);
    }
    assert(a.mood.all.decisions>0);
    for(const k of Object.keys(a.mood.all)){
      if(k==='contributionSum')continue;
      assert.equal(a.mood.all[k],a.mood.negative[k]+a.mood.nonnegative[k],k+' partition');
      assert(a.mood.low[k]<=a.mood.negative[k]);
    }
    const row={arm,scenario:s.scenario,summary:s,audit:a};
    result.push(row);
    console.log('SIGHT_BELONGING_AUDIT '+JSON.stringify(row));
  }
}
writeFileSync('sight-belonging-audit.json',JSON.stringify(result,null,2)+'\n');
console.log('Exact report parity and sight counter reconciliation verified. Local marginal talk score is not a full counterfactual decision; no gates or baselines changed.');
