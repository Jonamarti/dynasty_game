import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readTraceReport} from './report.mjs'
const text = readFileSync(new URL('./fixtures/millers.json', import.meta.url), 'utf8')
const edit = f => { const data = JSON.parse(text); f(data,data.samples[0]); return JSON.stringify(data) }
test('retained Millers snapshots retain provenance and are not a physical water result', () => {
  const x = readTraceReport(text)
  assert.equal(x.seed,'quern')
  assert.deepEqual(x.samples.map(x=>x.tick),[35501,35554])
  for(const s of x.samples){
    assert.deepEqual(s.selection,{kind:'observed',value:'shelter'})
    assert.equal(s.frozenRoute.kind,'derived')
    assert.deepEqual(s.movement.value.from,s.movement.value.to)
    assert.deepEqual(s.drink,{kind:'not-measured'})
    assert.ok(s.raw.value.some(x=>x.id==='drink'))
    assert.ok(!s.admitted.value.includes('drink'))
  }
})
test('real zero units distinctly observed vs absent measurement', () => {
  assert.deepEqual(readTraceReport(edit((_r,s)=>s.drink={kind:'observed',value:{units:0}})).samples[0].drink,{kind:'observed',value:{units:0}})
  assert.throws(()=>readTraceReport(edit((_r,s)=>s.drink.value=0)),/unexpected value/)
})
test('schema and mixed provenance fail closed', () => {
  assert.throws(()=>readTraceReport(edit(r=>r.schema='dynasty-decision-report/v2')),/schema/)
  assert.throws(()=>readTraceReport(edit((_r,s)=>s.frozenRoute.value.state='f'.repeat(64))),/frozen route/)
})
test('rejects contradictions between raw, admitted and selected', () => {
  assert.throws(()=>readTraceReport(edit((_r,s)=>s.admitted.value.push('absent'))),/missing in raw/)
  assert.throws(()=>readTraceReport(edit((_r,s)=>s.selection.value='drink')),/missing in admitted/)
})
test('duplicates, ordering against checkpoint and oversized input rejected', () => {
  assert.throws(()=>readTraceReport(edit((r,s)=>r.samples.push(s))),/duplicate/)
  assert.throws(()=>readTraceReport(edit((_r,s)=>s.tick=5)),/sample identity/)
  assert.throws(()=>readTraceReport(text+' '.repeat(1_000_001)),/input size/)
})
test('route cannot masquerade as an observed trip or unknown result', () => {
  assert.throws(()=>readTraceReport(edit((_r,s)=>s.frozenRoute.kind='observed')),/frozen route/)
  assert.throws(()=>readTraceReport(edit((_r,s)=>s.frozenRoute.value.status='timeout')),/frozen route/)
  assert.equal(readTraceReport(edit((_r,s)=>Object.assign(s.frozenRoute.value,{status:'unreachable',waypoints:null,tiles:null}))).samples[0].frozenRoute.value.status,'unreachable')
})

const native = readFileSync(new URL('./fixtures/controlled-trace-v2.json', import.meta.url), 'utf8');
test('native frames preserve duplicate verbs, selection without a row, and partial evidence',()=>{
  const report=readTraceReport(native);
  const [f]=report.frames;
  assert.equal(report.build,null);
  assert.equal(report.seed,null);
  assert.equal(report.checkpoint,null);
  assert.deepEqual(f.decisions.map(d=>d.selectedRow),[1,null]);
  assert.deepEqual(f.decisions[0].rows.map(r=>r.action),['shelter','shelter']);
  assert.deepEqual(f.before.position,[2,3]);
  assert.deepEqual(f.after.position,[2.5,3]);
  assert.equal(f.effects[0].buildingShelter,0);
  assert.equal(f.droppedEffects,2);
});
test('native effects cannot cross actors or invent missing clock data',()=>{
  const change=fn=>{const x=JSON.parse(native);fn(x,x.frames[0]);return JSON.stringify(x);};
  assert.throws(()=>readTraceReport(change((_r,f)=>{f.effects[0].actorId=9;f.effects[0].subjectId=9;})),/effect identity/);
  assert.throws(()=>readTraceReport(change((_r,f)=>f.tick++)),/native frame/);
  assert.throws(()=>readTraceReport(change((_r,f)=>f.decisions[0].chosenRowIndex=4)),/selected row/);
  assert.throws(()=>readTraceReport(change((_r,f)=>f.droppedEffects=-1)),/native frame/);
  assert.throws(()=>readTraceReport(change((_r,f)=>delete f.effects[0].buildingShelter)),/thermal witness/);
  const f=readTraceReport(change((r,f)=>{f.after=null;r.status='actor_unavailable';})).frames[0];
  assert.equal(f.after,null);
});
