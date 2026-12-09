import {describe,expect,it} from 'vitest';
import {evaluateMatrixGate,renderMatrixGate} from '../../../tools/matrix-gate-lib.ts';
import {LAYERS} from '../../../tools/matrix-classification-lib.ts';
import type {ScenarioMatrixRecord} from '../../../tools/baseline-diff-lib.ts';
const base:ScenarioMatrixRecord[]=[{name:'world',passed:[...LAYERS],failed:[],na:['other']}];
const catalog={schema:1,mode:'classification-only',reference:'a'.repeat(40),
 checks:[...LAYERS.map(layer=>({id:layer,layer,domain:'fixture',rationale:'test'})),
 {id:'other',layer:'emergence',domain:'fixture',rationale:'test'}]};
type Row=typeof base[number];
const details=(rows:Row[])=>({version:1,scenarios:rows.map(r=>({name:r.name,
 passed:r.passed.length,failed:r.failed.length,notApplicable:r.na.length,
 checks:(['passed','failed','na'] as const).flatMap(status=>r[status].map(id=>({id,status,detail:'measured '+id})))}))});
const changed=(id:string,to:'failed'|'na')=>[{...base[0]!,passed:base[0]!.passed.filter(x=>x!==id),
 failed:to==='failed'?[id]:[],na:to==='na'?['other',id]:['other']}];
describe('M16 #182 temporary capability-first acceptance',()=>{
 it('pauses only emergent regression, retaining actual failure and historical evidence',()=>{
  const a=changed('emergence','failed'),r=evaluateMatrixGate(base,a,details(a),catalog);
  expect(r.status).toBe('accepted-under-policy');
  expect(r.historicalRegressionCount).toBe(1);
  expect(r.paused).toMatchObject([{id:'emergence',from:'passed',to:'failed',detail:'measured emergence'}]);
  expect(r.blocking).toHaveLength(0);
  expect(renderMatrixGate(r)).toContain('paused (not passed)');
 });
 it('keeps lost emergent opportunity as NA, not pass',()=>{
  const a=changed('emergence','na'),r=evaluateMatrixGate(base,a,details(a),catalog);
  expect(r.paused).toMatchObject([{to:'na',disposition:'coverage-lost'}]);
 });
 it('blocks new failures and lost coverage in every other layer',()=>{
  for(const layer of LAYERS.filter(x=>x!=='emergence'))for(const to of ['failed','na'] as const){
   const a=changed(layer,to),r=evaluateMatrixGate(base,a,details(a),catalog);
   expect(r.status).toBe('blocked');
   expect(r.blocking).toMatchObject([{id:layer,to}]);
   expect(r.paused).toHaveLength(0);
  }
 });
 it('blocks a mechanism failure even alongside paused emergence',()=>{
  const a=[{...base[0]!,passed:base[0]!.passed.filter(x=>x!=='emergence'&&x!=='integrity'),
   failed:['emergence','integrity']}];
  const r=evaluateMatrixGate(base,a,details(a),catalog);
  expect(r.blocking.map(x=>x.id)).toEqual(['integrity']);
  expect(r.paused.map(x=>x.id)).toEqual(['emergence']);
 });
 it('rejects missing scenarios, checks, measurements and unknown classification',()=>{
  const a=changed('emergence','failed');
  expect(()=>evaluateMatrixGate(base,[],details([]),catalog)).toThrow(/coverage/);
  const missing=[{...a[0]!,na:[]}];
  expect(()=>evaluateMatrixGate(base,missing,details(missing),catalog)).toThrow(/coverage/);
  expect(()=>evaluateMatrixGate(base,a,{version:1,scenarios:[]},catalog)).toThrow(/measurement/i);
  expect(()=>evaluateMatrixGate(base,a,details(a),{...catalog,checks:catalog.checks.slice(1)})).toThrow(/classification/i);
 });
 it('reactivates historical strict mode without changing the catalog or observed statuses',()=>{
  const a=changed('emergence','failed'),r=evaluateMatrixGate(base,a,details(a),catalog,undefined,'historical-strict');
  expect(r.status).toBe('blocked');
  expect(r.paused).toHaveLength(0);
  expect(r.blocking).toMatchObject([{id:'emergence',to:'failed'}]);
 });
 it('validates shard coverage and leaves inherited failures visible, not newly approved',()=>{
  const b=[...base,{name:'another',passed:[],failed:['integrity'],na:[]}];
  const a=changed('emergence','failed');
  expect(evaluateMatrixGate(b,a,details(a),catalog,{part:1,total:2}).scenarioCount).toBe(1);
  expect(()=>evaluateMatrixGate(b,a,details(a),catalog,{part:2,total:2})).toThrow(/coverage/);
  const inherited=[{name:'another',passed:[],failed:['integrity'],na:[]}];
  const r=evaluateMatrixGate(b,inherited,details(inherited),catalog,{part:2,total:2});
  expect(r.totals.find(x=>x.layer==='integrity')?.inheritedFailures).toBe(1);
 });
});
