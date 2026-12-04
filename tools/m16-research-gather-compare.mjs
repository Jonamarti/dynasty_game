import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (arm, policy) => JSON.parse(readFileSync('evidence/' + arm + '-' + policy + '/research-slots.json', 'utf8'));
const sum = (rows, key) => rows.reduce((total,row) => total + row[key],0);
function summarize(r) {
  const {researchAttention:a,researchSlots:s,gates}=r.audit;
  assert.equal(sum(a.blockingWindows,'samples'),sum(s.rows,'blockingSamples'));
  for(const row of a.blockingWindows) {
    assert.equal(row.firstSamples+row.observedWindows,row.samples);
    assert.equal(row.totals.workable,row.totals.selected+row.totals.lostTie+row.totals.lostPressure);
  }
  assert(r.survivalSamples.length > 0);
  const end=r.survivalSamples.at(-1), minPop=Math.min(...r.survivalSamples.map(x=>x.population));
  const windows=a.blockingWindows, clothes=windows.filter(x=>x.tech==='clothing');
  const ideas=a.rows;
  const clothingAll=ideas.filter(x=>x.tech==='clothing');
  return {
    arm:r.arm, policy:r.policy, end, minPop, steps:r.steps, adultDays:s.adultDays,
    researchGatherSelections:Object.fromEntries(Object.entries(r.researchCounters).filter(([k])=>k.startsWith('research_material_gather_'))),
    fullDays:s.fullDays, blockedTargetDays:s.blockedTargetDays,
    blockedPer100AdultDays:s.adultDays > 0 ? 100*s.blockedTargetDays/s.adultDays : null,
    noEffortWindows:sum(windows,'noEffort'), neverSelectedWindows:sum(windows,'neverSelected'),
    clothingBlockingWindows:sum(clothes,'samples'),
    clothingNeverSelectedWindows:sum(clothes,'neverSelected'),
    clothingBlockingSelected:sum(clothes.map(x=>x.totals),'selected'),
    clothingBlockingEffort:sum(clothes.map(x=>x.totals),'ponderTicks')+sum(clothes.map(x=>x.totals),'discussTicks'),
    clothingTotalSelected:sum(clothingAll,'selected'),
    clothingTotalEffort:sum(clothingAll,'ponderTicks')+sum(clothingAll,'discussTicks'),
    viableHiddenByFirst:sum(ideas,'viableHiddenByFirst'),
    discovery:r.discovery, labourCounters:r.labourCounters, gates,
    failedChecks:r.allChecks.filter(c=>!c.ok&&!c.skipped), skippedChecks:r.allChecks.filter(c=>c.skipped).map(c=>c.id),
    blockingWindows:windows, researchCounters:r.researchCounters,
  };
}
for(const arm of ['control','candidate']){
  const legacy=read(arm,'legacy'),gather=read(arm,'gather');
  assert.equal(legacy.seed,gather.seed);
  assert.equal(legacy.steps,36000);
  assert.equal(gather.requestedSteps,36000); // Early extinction is evidence, not an infrastructure error.
  assert.equal(legacy.policy,'legacy');assert.equal(gather.policy,'gather');
  const before=summarize(legacy), after=summarize(gather);
  assert.equal(Object.keys(before.researchGatherSelections).length,0);
  console.log('RESEARCH_GATHER_PAIR '+JSON.stringify({arm,legacy:before,gather:after}));
}
console.log('Research gather selections count decisions, not successful transfers. Compare actual prototypes, survival and saturation. No rebaseline or forced discovery.');
