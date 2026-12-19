// Derive phases from physical drinking and observed commitments only.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [latest, control, out] = process.argv.slice(2);
assert(latest && control && out);
const read = (dir, name) => JSON.parse(readFileSync(join(dir, name+'.json'), 'utf8'));
const union=read(latest,'candidate-union-observed'), knownUnion=read(control,'union-observed');
const dominant=read(control,'dominant-observed');
assert.deepEqual(union,knownUnion,'the original union witnesses must match the validated V3 arm');
assert.equal(dominant.mode,'dominant-observed');
assert.equal(union.rows.length,14);
assert.equal(dominant.rows.length,14);
const focus=['thirsty-inside','thirsty-inside-low-cold','thirsty-doorway',
             'both-doorway','both-inside','no-staged-intake'];
function classify(r) {
  const who=r.prepared.actor;
  const rows=r.frames.map(f=>{
    const own=f.effects.filter(e=>e.subjectId===who);
    const fresh=own.filter(e=>e.kind==='water'&&e.source==='fresh');
    const heat=own.find(e=>e.kind==='thermal_update');
    const stops=own.filter(e=>e.kind==='stop_notice');
    const meal=own.filter(e=>e.kind==='meal');
    const arrival=f.gateChecks.filter(g=>g.actorId===who&&g.action==='drink'&&g.scope==='arrival');
    const decisions=f.decisions.map(d=>({source:d.source,chosen:d.chosen,allowed:d.allowed,
      offers:d.sharedSurvivalOffers, atChoice:d.atChoice,afterThink:d.afterThink,
      choices:d.rows.filter(x=>['drink','eat','shelter','go_home','sleep','rest','wander','explore'].includes(x.action)),
      entry:d.entryChecks}));
    const drinkIntent=[f.before.action,f.after.action,...decisions.flatMap(d=>[d.chosen,d.afterThink?.action])]
      .includes('drink');
    let unclamped=null;
    if(heat) {
      // Exact fixture uses DEFAULT_CONFIG.needs.coldRate (Config.ts, 0.06).
      // Assert the raw reconstruction lands on the witnessed value everywhere.
      unclamped=heat.coldBefore + heat.effectiveChill*0.06 - heat.effectiveWarming*0.06;
      assert.equal(Math.max(0,Math.min(100,unclamped)),heat.coldAfter,
        r.spec.label+' cold reconstruction at '+f.tick);
    }
    return {tick:f.tick,before:f.before,after:f.after,heat,unclamped,meal,fresh,arrival,stops,decisions,drinkIntent};
  });
  const first=rows.find(f=>f.fresh.length), last=rows.findLast(f=>f.fresh.length);
  const firstCoveredAfter=last ? rows.find(f=>f.tick>last.tick&&(f.heat?.buildingShelter??0)>0) : null;
  const phases={};
  for(const f of rows) {
    const phase=f.fresh.length?'actual_fresh_drink':!first
      ?f.drinkIntent?'committed_without_fresh_effect':'no_fresh_effect_other'
      :f.tick<first.tick?f.drinkIntent?'committed_before_first_drink':'other_before_first_drink'
      :f.tick<last.tick?'between_drink_effects'
      :firstCoveredAfter&&f.tick>=firstCoveredAfter.tick?'after_first_return_to_building_protection'
      :'after_last_drink_before_building_protection';
    f.phase=phase;
    const p=phases[phase]??={ticks:0,thermalTicks:0,buildingProtected:0,upperClipped:0,lowerClipped:0};
    p.ticks++;
    if(f.heat){
      p.thermalTicks++;
      p.buildingProtected+=Number(f.heat.buildingShelter>0);
      p.upperClipped+=Number(f.unclamped>100);
      p.lowerClipped+=Number(f.unclamped<0);
    }
  }
  return {summary:{scene:r.spec.label,firstFreshTick:first?.tick??null,lastFreshTick:last?.tick??null,
      firstBuildingProtectionAfterLast:firstCoveredAfter?.tick??null,
      actualArrivalSources:[...new Set(rows.flatMap(f=>f.arrival.map(a=>a.source)))],
      phases},prepared:r.prepared,rows};
}
mkdirSync(out,{recursive:true});
const summary=[];
for (const label of focus) {
  const pair={};
  for (const arm of [dominant,union]) {
    const r=arm.rows.find(rr=>rr.spec.label===label);
    assert(r);assert.equal(r.frames.length,80);
    pair[arm.mode]=classify(r);
  }
  assert.deepEqual(pair['dominant-observed'].prepared,pair['union-observed'].prepared,'same initial opportunity');
  if(label==='no-staged-intake') for(const result of Object.values(pair)) {
    assert.equal(result.summary.firstFreshTick,null,'negative control consumed freshwater');
    assert.equal(result.prepared.well,null,'negative control staged a well');
  }
  summary.push(Object.values(pair).map(v=>v.summary));
  writeFileSync(join(out,label+'.json'),JSON.stringify(pair));
}
writeFileSync(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
for(const row of summary) console.log('WINTER_ROUTE '+JSON.stringify(row));
