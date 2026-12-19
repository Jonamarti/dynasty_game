import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const [verb,root]=process.argv.slice(2);
assert(root);
if(verb==='prepare'){
  const source=readFileSync(join(root,'candidate/tools/m16-234-v3-shelter-continuation-harness.mjs'),'utf8');
  const needle=' const {sim,p,site,well,door}=prepare(spec);';
  assert.equal(source.split(needle).length,2);
  const proposed="import {setExperimentalShelterInterior} from '../src/sim/systems/ActionSystem.ts';\n"
    +source.replace(needle,needle+'\n setExperimentalShelterInterior(sim.world,true);');
  writeFileSync(join(root,'candidate/tools/m16-shelter-interior-enabled-harness.mjs'),proposed);
}else{
  assert.equal(verb,'compare');
  const read=(...p)=>JSON.parse(readFileSync(join(root,...p),'utf8'));
  const parent=read('control','extended.json');
  const off=read('out','off.json'),on=read('out','on.json');
  assert.equal(parent.rows.length,6);
  assert.deepEqual(off,parent,'default must match exact parent in all six 160-tick cases');
  assert.equal(on.rows.length,6);
  assert.equal(on.mode,off.mode);
  const needsFix=new Set(['thirsty-inside','both-inside']);
  const summary=[];
  for(const [i,row] of on.rows.entries()){
    const base=off.rows[i],name=row.spec.label;
    assert.deepEqual(row.spec,base.spec);
    assert.deepEqual(row.prepared,base.prepared);
    assert.equal(row.frames.length,160);
    assert.equal(row.samples.length,161);
    const waterBefore=f=>f.effects.filter(e=>e.kind==='water'&&e.subjectId===row.prepared.actor&&e.source==='fresh');
    assert.deepEqual(row.frames.slice(0,80),base.frames.slice(0,80),name+' original phase');
    assert.deepEqual(row.samples.slice(0,81),base.samples.slice(0,81),name+' original checkpoints');
    let repaired=null;
    if(needsFix.has(name)){
      const positive=f=>f.effects.some(e=>e.kind==='thermal_update'&&e.subjectId===row.prepared.actor&&e.buildingShelter>0);
      assert(!base.frames.slice(80).some(positive),name+' must reproduce lost protection without opt-in');
      const entry=row.frames.find(f=>f.movementAfter?.actualInside);
      const cover=row.frames.slice(80).find(positive);
      assert(entry&&cover&&cover.tick>=entry.tick,name+' must enter before gaining protection');
      assert(row.frames.some(f=>f.tick<entry.tick&&waterBefore(f).length),name+' must still drink first');
      for(const f of row.frames.slice(80).filter(f=>f.tick<entry.tick)) {
        assert(!f.effects.some(e=>e.kind==='fatigue_recovery'&&e.action==='shelter'),name+' false recovery');
      }
      repaired={entry:entry.tick,covered:cover.tick};
    }else{
      assert.deepEqual(row,base,name+' the neighboring control changed');
    }
    summary.push({name,repaired});
  }
  writeFileSync(join(root,'out/comparison.json'),JSON.stringify(summary,null,2)+'\n');
  console.log('SHELTER_COMPARISON '+JSON.stringify(summary));
}
