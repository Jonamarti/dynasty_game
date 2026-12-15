import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {classifyMatrix,renderClassification,validateClassification} from '../../../tools/matrix-classification-lib.ts';
import {parseScenarioMatrix} from '../../../tools/baseline-diff-lib.ts';

const baseline=[{name:'world',passed:['integrity','population','food'],failed:['legacy'],na:['taming']}];
const actual=[{name:'world',passed:[],failed:['integrity','population','legacy','taming'],na:['food']}];
const catalog={schema:1,mode:'classification-only',reference:'a'.repeat(40),checks:[
 {id:'integrity',layer:'integrity'},{id:'population',layer:'emergence'},{id:'food',layer:'interaction'},
 {id:'legacy',layer:'controlled-capability'},{id:'taming',layer:'interaction'}
].map(r=>({...r,domain:'fixture',rationale:'explicit test classification'}))};
const detail=(matrix:typeof actual)=>({version:1,scenarios:matrix.map(r=>({name:r.name,passed:r.passed.length,failed:r.failed.length,notApplicable:r.na.length,
 checks:(['passed','failed','na'] as const).flatMap(status=>r[status].map(id=>({id,status,detail:'measurement for '+id})))}))});
const report=()=>classifyMatrix(baseline,actual,detail(actual),catalog);
describe('mechanism-first matrix shadow classification',()=>{
 it('covers exactly every registered historical check and has no duplicate IDs',()=>{
  const read=(path:string):unknown=>JSON.parse(readFileSync(path,'utf8'));
  const base=parseScenarioMatrix(read('fixtures/matrix-baseline.json'));
  const registry=validateClassification(read('fixtures/matrix-check-classification.json'),base);
  expect(registry.size).toBe(new Set(base.flatMap(r=>[...r.passed,...r.failed,...r.na])).size);
  expect(registry.get('no-nan')?.layer).toBe('integrity');
  expect(registry.get('people-survive')?.layer).toBe('emergence');
  expect(registry.get('the-wise-avoid-baneberries')?.layer).toBe('conditional-capability');
 });
 it('separates strict mechanism failures, emergent outcomes, coverage loss and inherited failures',()=>{
  const r=report(),byId=new Map(r.rows.map(x=>[x.id,x]));
  expect(r.regressionCount).toBe(4);
  expect(byId.get('integrity')?.disposition).toBe('strict-mechanism-investigation');
  expect(byId.get('population')?.disposition).toBe('emergent-outcome-investigation');
  expect(byId.get('food')?.disposition).toBe('coverage-lost');
  expect(byId.get('legacy')?.regression).toBe(false);
  expect(byId.get('taming')?.regression).toBe(true);
  expect(r.totals.find(x=>x.layer==='controlled-capability')?.inheritedFailures).toBe(1);
  expect(r.totals.find(x=>x.layer==='interaction')).toMatchObject({newFailures:1,lostCoverage:1});
  expect(renderClassification(r)).toContain('All existing CI gates remain in force');
 });
 it('rejects missing, duplicate, extra and invalid classifications',()=>{
  const good=catalog.checks;
  for(const checks of [good.slice(1),[...good,good[0]],[...good,{...good[0],id:'typo'}],
    good.map((r,i)=>i===0?{...r,layer:'ignore'}:r)]){
    expect(()=>classifyMatrix(baseline,actual,detail(actual),{...catalog,checks})).toThrow();
  }
 });
 it('rejects missing or extra matrix coverage',()=>{
  for(const bad of [[],[{...actual[0],na:[]}],[{...actual[0],na:['food','new']}]]){
   expect(()=>classifyMatrix(baseline,bad,detail(bad),catalog)).toThrow(/coverage/);
  }
 });
 it('rejects missing, duplicate, contradictory and empty observations',()=>{
  for(const mutate of [
   (d:ReturnType<typeof detail>)=>{d.scenarios[0]!.checks.pop();},
   (d:ReturnType<typeof detail>)=>{d.scenarios[0]!.checks.push(d.scenarios[0]!.checks[0]!);},
   (d:ReturnType<typeof detail>)=>{d.scenarios[0]!.checks[0]!.status='passed';},
   (d:ReturnType<typeof detail>)=>{d.scenarios[0]!.checks[0]!.detail='';},
   (d:ReturnType<typeof detail>)=>{d.scenarios[0]!.failed++;},
   (d:ReturnType<typeof detail>)=>{d.scenarios.push(d.scenarios[0]!);},
  ]){
   const d=detail(actual);mutate(d);
   expect(()=>classifyMatrix(baseline,actual,d,catalog)).toThrow();
  }
 });
 it('validates the full registry against a shard but never requires unrelated measurements',()=>{
  const full=[...baseline,{name:'other',passed:['other'],failed:[],na:[]}];
  const fullCatalog={...catalog,checks:[...catalog.checks,{...catalog.checks[0]!,id:'other'}]};
  const r=classifyMatrix(full,actual,detail(actual),fullCatalog,{part:1,total:2});
  expect(r.registeredTypes).toBe(6);expect(r.scenarioCount).toBe(1);
  expect(()=>classifyMatrix(full,actual,detail(actual),fullCatalog,{part:2,total:2})).toThrow();
  expect(()=>classifyMatrix(full,actual,detail(actual),fullCatalog,{part:0,total:2})).toThrow();
 });
 it('does not turn a lost controlled opportunity into a passed check',()=>{
  const a=[{name:'world',passed:[],failed:[],na:['integrity','population','food','legacy','taming']}];
  const r=classifyMatrix(baseline,a,detail(a),catalog);
  expect(r.rows.find(x=>x.id==='integrity')).toMatchObject({to:'na',regression:true,disposition:'coverage-lost'});
 });
});
