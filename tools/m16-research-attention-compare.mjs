import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
for (const arm of ['control', 'candidate']) {
  const { audit } = JSON.parse(readFileSync('evidence/' + arm + '/research-slots.json', 'utf8'));
  const attention = audit.researchAttention, slots = audit.researchSlots;
  assert(attention.decisions > 0);
  const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);
  const reconcile = row => {
    assert.equal(row.workable, row.selected + row.lostTie + row.lostPressure);
    assert.equal(row.selected, row.comfortAllowed + row.comfortBlocked);
    assert(row.rawOffered <= row.comfortAllowed);
    assert(row.finalOffered <= row.rawOffered);
    assert(row.allowedOffered <= row.finalOffered);
    assert(row.decisionOffered <= row.allowedOffered);
    assert(row.chosen + row.otherChosen <= row.decisionOffered);
    assert(row.otherHigherScore <= row.otherChosen);
    assert(row.viableHiddenByFirst <= row.materialsReady);
    assert(row.materialsReady <= row.readyByInsight);
    assert(row.prototypeChosen <= row.prototypeFinalOffered);
    assert(row.prototypeFinalOffered <= row.prototypeRawOffered);
    assert(row.prototypeRawOffered <= row.prototypeSelected);
    assert(row.prototypeSelected <= row.readyByInsight);
  };
  for (const row of attention.rows) reconcile(row);
  assert.equal(sum(attention.blockingWindows, 'samples'), sum(slots.rows, 'blockingSamples'));
  for (const row of attention.blockingWindows) {
    const slot = slots.rows.find(r => r.tech === row.tech && r.stage === row.stage);
    assert(slot);
    assert.equal(row.samples, slot.blockingSamples);
    assert.equal(row.firstSamples + row.observedWindows, row.samples);
    assert(row.noDecisions <= row.observedWindows && row.noEffort <= row.observedWindows);
    assert(row.neverSelected <= row.observedWindows && row.alwaysComfortBlocked <= row.observedWindows);
    assert(row.viablePrototypeHidden <= row.observedWindows);
    reconcile(row.totals);
  }
  console.log('RESEARCH_ATTENTION_SUMMARY ' + JSON.stringify({
    arm, decisions: attention.decisions,
    samples: sum(attention.rows, 'samples'),
    lostTie: sum(attention.rows, 'lostTie'), lostPressure: sum(attention.rows, 'lostPressure'),
    effortTicks: sum(attention.rows, 'ponderTicks') + sum(attention.rows, 'discussTicks'),
    viableHiddenByFirst: sum(attention.rows, 'viableHiddenByFirst'),
    blockingWindows: attention.blockingWindows.sort((a,b) => b.samples-a.samples),
    ends: attention.ends,
  }));
}
console.log('Attention counts are decision samples and preceding observed intervals, not person-days; no causal claim from aggregates alone.');
