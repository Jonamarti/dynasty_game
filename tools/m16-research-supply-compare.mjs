import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
function validate(row) {
  const t=row.totals;
  assert(t.missingDecisions<=t.readyDecisions);
  for(const key of ['capacityKnown','anyFitsOne','anyDirectSource','anyStockedStore','workGatePassed','matchingChosenMaterial']) assert(t[key]<=t.missingDecisions,key);
  assert(t.allDeficitsFit<=t.capacityKnown);
  assert(t.anyFitsOne<=t.capacityKnown);
  assert(t.allMissingHaveDirectSource<=t.anyDirectSource);
  assert(t.anyActionable<=t.anyDirectSource && t.anyActionable<=t.anyFitsOne);
  assert(t.actionableAndWorkGate<=t.anyActionable && t.actionableAndWorkGate<=t.workGatePassed);
  for(const item of row.items) {
    for(const key of ['capacityKnown','fitsOne','fitsDeficit','node','pile','grass','stockedStore','directSource','matchingChosenMaterial']) assert(item[key]<=item.missingDecisions,key);
    assert(item.fitsOne<=item.capacityKnown);
    assert(item.actionable<=item.fitsOne && item.actionable<=item.directSource);
    assert(item.actionableAndWorkGate<=item.actionable);
    assert(item.missingDecisions<=t.missingDecisions);
  }
  assert(sum(row.items,'missingDecisions')>=t.missingDecisions);
}
for(const arm of ['control','candidate']) {
  const r=JSON.parse(readFileSync('evidence/'+arm+'/research-slots.json','utf8'));
  const {researchSupply:s,researchAttention:a}=r.audit;
  assert(s.rows.length>0);
  for(const row of s.rows) {
    validate(row);
    const refs=a.rows.filter(x=>x.tech===row.tech);
    assert.equal(row.totals.readyDecisions,sum(refs,'readyByInsight'));
    assert.equal(row.totals.missingDecisions,sum(refs,'readyByInsight')-sum(refs,'materialsReady'));
  }
  assert.equal(sum(s.rows.map(x=>x.totals),'readyDecisions'),sum(a.rows,'readyByInsight'));
  for(const row of s.blockingWindows) {
    validate(row);
    const refs=a.blockingWindows.filter(x=>x.tech===row.tech).map(x=>x.totals);
    assert.equal(row.totals.readyDecisions,sum(refs,'readyByInsight'));
    assert.equal(row.totals.missingDecisions,sum(refs,'readyByInsight')-sum(refs,'materialsReady'));
    assert(row.actionableWindows<=row.missingWindows && row.missingWindows<=row.windows);
    assert(row.noDirectSourceWindows<=row.missingWindows);
  }
  assert.equal(sum(s.blockingWindows.map(x=>x.totals),'readyDecisions'),sum(a.blockingWindows.map(x=>x.totals),'readyByInsight'));
  console.log('RESEARCH_SUPPLY_SUMMARY '+JSON.stringify({arm,...s}));
}
console.log('Read-only observations of local supply. No direct source found does not establish global scarcity. Store stock is not permission. Matching chosen errand is not research intent.');
