import {readFileSync} from 'node:fs';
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

describe('M16 #214 verified outcome reclassification',()=>{
 const catalog=JSON.parse(readFileSync('fixtures/matrix-check-classification.json','utf8')) as {schema:number;mode:string;reference:string;checks:{id:string;layer:string;domain:string;rationale:string;note?:string}[]};
 const outcomeFixtures={
  'the-watched-intervene':'m16-isolated-intervene.test.ts',
  'the-hurt-are-tended':'m16-isolated-tend.test.ts',
  'jobs-bias-work':'m16-isolated-jobs.test.ts',
  'people-eat-meat':'m16-isolated-eat-meat.test.ts',
  'children-are-taught':'m16-isolated-teach.test.ts',
 };
 const fast=readFileSync('vitest.fast.config.ts','utf8');
 it('keeps the registered replacement capabilities in the fast suite',()=>{
  for(const [id,file] of Object.entries(outcomeFixtures)){
   const path='src/sim/__tests__/'+file;
   expect(catalog.checks.find(x=>x.id===id)?.layer).toBe('emergence');
   expect(fast).toContain("'"+path+"'");
   expect(readFileSync(path,'utf8')).toContain('describe(');
  }
 });
 it('accepts observed world-frequency changes without hiding the raw status',()=>{
  const ids=Object.keys(outcomeFixtures);
  const fixtureCatalog={...catalog,checks:catalog.checks.filter(x=>ids.includes(x.id))};
  const b=[{name:'world',passed:ids,failed:[],na:[]}];
  for(const to of ['failed','na'] as const){
   const a=[{name:'world',passed:[],failed:to==='failed'?ids:[],na:to==='na'?ids:[]}];
   const result=evaluateMatrixGate(b,a,details(a),fixtureCatalog);
   expect(result.status).toBe('accepted-under-policy');
   expect(result.paused).toHaveLength(ids.length);
   expect(result.blocking).toHaveLength(0);
   expect(result.paused.map(x=>x.id).sort()).toEqual([...ids].sort());
   expect(result.paused.every(x=>x.to===to)).toBe(true);
   const historical=evaluateMatrixGate(b,a,details(a),fixtureCatalog,undefined,'historical-strict');
   expect(historical.blocking).toHaveLength(ids.length);
   expect(historical.paused).toHaveLength(0);
  }
 });
 it('does not relax mixed predicates, physical integrity or performance',()=>{
  const strict=['the-wise-avoid-baneberries','people-act-on-what-they-know','hands-limit-loads','no-nan','perf-budget','trials-accumulate','animals-are-tamed','knowledge-is-passed-on','spatial-hash-spreads'];
  for(const id of strict)expect(catalog.checks.find(x=>x.id===id)?.layer).not.toBe('emergence');
  const b=[{name:'world',passed:strict,failed:[],na:[]}];
  const a=[{name:'world',passed:[],failed:strict,na:[]}];
  const result=evaluateMatrixGate(b,a,details(a),{...catalog,checks:catalog.checks.filter(x=>strict.includes(x.id))});
  expect(result.blocking).toHaveLength(strict.length);
  expect(result.paused).toHaveLength(0);
 });
});

describe('M16 #219 trial opportunity versus observed proof invariant',()=>{
 const fullCatalog=JSON.parse(readFileSync('fixtures/matrix-check-classification.json','utf8')) as {schema:number;mode:string;reference:string;checks:{id:string;layer:string;domain:string;rationale:string;note?:string}[]};
 const id='trials-accumulate';
 const strictId='spatial-hash-spreads';
 const fixtureCatalog={...fullCatalog,checks:fullCatalog.checks.filter(x=>x.id===id||x.id===strictId)};
 const b=[{name:'world',passed:[id,strictId],failed:[],na:[]}];
 const noProof='nothing was proven, so nothing was tried more than once';
 const observe=(rows:Row[],reason:string)=>{
  const d=details(rows);
  for(const scenario of d.scenarios)for(const check of scenario.checks)
   if(check.id===id)check.detail=reason;
  return d;
 };
 it('requires the prepared prototype fixture and preserves the strict interaction classification',()=>{
  const path='src/sim/__tests__/m16-isolated-trials.test.ts';
  expect(fullCatalog.checks.find(x=>x.id===id)?.layer).toBe('interaction');
  expect(readFileSync('vitest.fast.config.ts','utf8')).toContain("'"+path+"'");
  expect(readFileSync(path,'utf8')).toContain('describe(');
 });
 it('reports the exact zero-proof N/A without calling it a pass',()=>{
  const a=[{name:'world',passed:[strictId],failed:[],na:[id]}];
  const r=evaluateMatrixGate(b,a,observe(a,noProof),fixtureCatalog);
  expect(r.status).toBe('accepted-under-policy');
  expect(r.historicalRegressionCount).toBe(1);
  expect(r.paused).toMatchObject([{id,layer:'interaction',from:'passed',to:'na',disposition:'coverage-lost',detail:noProof}]);
  expect(r.blocking).toHaveLength(0);
  expect(renderMatrixGate(r)).toContain('paused (not passed)');
  const historical=evaluateMatrixGate(b,a,observe(a,noProof),fixtureCatalog,undefined,'historical-strict');
  expect(historical.paused).toHaveLength(0);
  expect(historical.blocking).toMatchObject([{id,to:'na'}]);
 });
 it('keeps actual failed trials and an unknown N/A reason strict',()=>{
  const failed=[{name:'world',passed:[strictId],failed:[id],na:[]}];
  const r=evaluateMatrixGate(b,failed,observe(failed,'1 trials went well across 1 designs proven, 0 went badly'),fixtureCatalog);
  expect(r.status).toBe('blocked');
  expect(r.blocking).toMatchObject([{id,to:'failed'}]);
  expect(r.paused).toHaveLength(0);
  // Even the exact opportunity text must not hide an observed failure.
  expect(evaluateMatrixGate(b,failed,observe(failed,noProof),fixtureCatalog).blocking).toHaveLength(1);
  const a=[{name:'world',passed:[strictId],failed:[],na:[id]}];
  const unknown=evaluateMatrixGate(b,a,observe(a,'unexpected missing measurement'),fixtureCatalog);
  expect(unknown.blocking).toMatchObject([{id,to:'na'}]);
  expect(unknown.paused).toHaveLength(0);
 });
 it('never pauses an unrelated failure or missing coverage alongside no proof',()=>{
  const a=[{name:'world',passed:[],failed:[strictId],na:[id]}];
  const r=evaluateMatrixGate(b,a,observe(a,noProof),fixtureCatalog);
  expect(r.status).toBe('blocked');
  expect(r.blocking.map(x=>x.id)).toEqual([strictId]);
  expect(r.paused.map(x=>x.id)).toEqual([id]);
  const missing=[{name:'world',passed:[],failed:[],na:[id]}];
  expect(()=>evaluateMatrixGate(b,missing,observe(missing,noProof),fixtureCatalog)).toThrow(/coverage/);
  const mismatch=observe(a,noProof);
  mismatch.scenarios[0]!.checks.find(x=>x.id===id)!.status='passed';
  expect(()=>evaluateMatrixGate(b,a,mismatch,fixtureCatalog)).toThrow(/status mismatch/);
 });
});
