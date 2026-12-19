import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const [mode,root]=process.argv.slice(2);
assert(root);
if(mode==='prepare') {
  const p=join(root,'lab/tools/m16-234-v2-arbitration-comparison.mjs');
  const raw=readFileSync(p,'utf8');
  assert.equal(createHash('sha256').update(raw).digest('hex'),
    '2d249db845852f4c7566513d47931e037c0177fd41f752b7ca5947b83b222fd0');
  const inject=(s,needle,replacement)=>{
    assert.equal(s.split(needle).length,2,'ambiguous or missing instrumentation point');
    return s.replace(needle,replacement);
  };
  const altered=inject(inject(raw," const {sim,p,site,well,door}=prepare(spec);",
    " const {sim,p,site,well,door}=prepare(spec);\n const waterLookups=observeWaterOffers(sim,p);"),
    "return {spec,prepared,samples,final:state(p),telemetry:telemetry.snapshot(),max:telemetry.maxSnapshot(),frames};",
    "return {spec,prepared,samples,final:state(p),telemetry:telemetry.snapshot(),max:telemetry.maxSnapshot(),frames,waterLookups};");
  writeFileSync(join(root,'candidate/tools/m16-234-v3-water-offer-harness.mjs'),
    "import {observeWaterOffers} from './m16-234-v3-water-offer-probe.mjs';\n"+altered);
} else {
  assert.equal(mode,'compare');
  const baseline=JSON.parse(readFileSync(join(root,'control/candidate-union-observed.json'),'utf8'));
  const latest=JSON.parse(readFileSync(join(root,'out/observed.json'),'utf8'));
  assert.equal(baseline.rows.length,14);
  assert.equal(latest.rows.length,14);
  assert.equal(latest.mode,baseline.mode);
  const summary=[];
  for(const [i,row] of latest.rows.entries()) {
    const {waterLookups,...projection}=row;
    assert.deepEqual(projection,baseline.rows[i],row.spec.label+' probes must preserve simulation, exact traces and telemetry');
    const frame=row.frames.find(f=>f.decisions.some(d=>d.chosen==='drink'&&d.afterThink?.target?.x!==null));
    const choice=frame?.decisions.find(d=>d.chosen==='drink');
    const matching=choice ? waterLookups.filter(o=>o.tick===frame.tick&&o.offer.target&&
      o.offer.target.x===choice.afterThink?.target?.x&&o.offer.target.y===choice.afterThink?.target?.y) : [];
    const hydrated=row.frames.some(f=>f.effects.some(e=>e.kind==='water'&&e.source==='fresh'&&e.subjectId===row.prepared.actor));
    if(['thirsty-inside','thirsty-doorway','both-doorway'].includes(row.spec.label)) {
      assert(hydrated,row.spec.label+' expected prior physical drink');
      assert(matching.length,row.spec.label+' no exact matching committed-offer witness');
    }
    const last=row.frames.findLast(f=>f.effects.some(e=>e.kind==='water'&&e.source==='fresh'&&e.subjectId===row.prepared.actor));
    const followup=last ? row.frames.filter(f=>f.tick>last.tick)
      .flatMap(f=>f.decisions.map(d=>({tick:f.tick,source:d.source,chosen:d.chosen,target:d.afterThink?.target??null}))) : [];
    summary.push({scene:row.spec.label,firstDrinkChoice:choice?{tick:frame.tick,source:choice.source}:null,
      matching,hydrated,postDrinkFirstChoices:followup.slice(0,4)});
  }
  writeFileSync(join(root,'out/summary.json'),JSON.stringify(summary,null,2)+'\n');
  for(const row of summary) console.log('WATER_OFFER '+JSON.stringify(row));
}
