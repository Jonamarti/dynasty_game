import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {evaluateMatrixGate} from '../../../tools/matrix-gate-lib.ts';
import type {ScenarioMatrixRecord} from '../../../tools/baseline-diff-lib.ts';
type Row=ScenarioMatrixRecord;
const details=(rows:Row[])=>({version:1,scenarios:rows.map(r=>({name:r.name,
 passed:r.passed.length,failed:r.failed.length,notApplicable:r.na.length,
 checks:(['passed','failed','na'] as const).flatMap(status=>r[status].map(id=>({id,status,detail:'measured '+id})))}))});

describe('M16 #182: reproductive opportunity versus observed invariant',()=>{
 const full=JSON.parse(readFileSync('fixtures/matrix-check-classification.json','utf8')) as
  {schema:number;mode:string;reference:string;checks:{id:string;layer:string;domain:string;rationale:string}[]};
 const roof='conception-needs-a-roof',gestation='the-pregnant-are-spared',warmth='shelter-answers-cold';
 const ids=[roof,gestation,warmth];
 const c={...full,checks:full.checks.filter(row=>ids.includes(row.id))};
 const b=[{name:'world',passed:ids,failed:[],na:[]}];
 const a=[{name:'world',passed:[],failed:[warmth],na:[roof,gestation]}];
 const roofReason='1 conceptions (need 5)',gestationReason='9 tasks begun by women in their last third (need 10)';
 function measured(rows:Row[], reasonA=roofReason, reasonB=gestationReason){
  const report=details(rows);
  for(const item of report.scenarios[0]!.checks){
   if(item.id===roof)item.detail=reasonA;
   if(item.id===gestation)item.detail=reasonB;
  }
  return report;
 }
 it('shows low natural coverage as N/A while observed cold failure still blocks',()=>{
  const result=evaluateMatrixGate(b,a,measured(a),c);
  expect(result.blocking.map(x=>x.id)).toEqual([warmth]);
  expect(result.paused).toEqual(expect.arrayContaining([
   expect.objectContaining({id:roof,to:'na',disposition:'coverage-lost',detail:roofReason}),
   expect.objectContaining({id:gestation,to:'na',disposition:'coverage-lost',detail:gestationReason}),
  ]));
  expect(result.historicalRegressionCount).toBe(3);
  const historical=evaluateMatrixGate(b,a,measured(a),c,undefined,'historical-strict');
  expect(historical.paused).toHaveLength(0);
  expect(historical.blocking.map(x=>x.id).sort()).toEqual([...ids].sort());
 });
 it('blocks actual violations even when presented with the N/A text',()=>{
  const failed=[{name:'world',passed:[warmth],failed:[roof,gestation],na:[]}];
  expect(evaluateMatrixGate(b,failed,measured(failed),c).blocking.map(x=>x.id).sort())
   .toEqual([roof,gestation].sort());
 });
 it('fails closed on unknown reasons or counts outside their actual opportunity floors',()=>{
  for(const [roofText,gestationText] of [
   ['5 conceptions (need 5)','10 tasks begun by women in their last third (need 10)'],
   ['999 conceptions (need 5)','missing measurement'],
   ['1 conceptions (need 6)','9 tasks begun by women in their last third (need 11)'],
   ['1 conceptions (need 5)\n','9 tasks begun by women in their last third (need 10) extra'],
  ]){
   const result=evaluateMatrixGate(b,a,measured(a,roofText,gestationText),c);
   expect(result.paused).toHaveLength(0);
   expect(result.blocking).toHaveLength(3);
  }
  const bad=measured(a);
  bad.scenarios[0]!.checks.find(x=>x.id===roof)!.status='failed';
  expect(()=>evaluateMatrixGate(b,a,bad,c)).toThrow(/status mismatch/);
 });
 it('keeps the fixed physical and measurement contracts independently registered',()=>{
  const fast=readFileSync('vitest.fast.config.ts','utf8');
  for(const file of ['conception-roof.test.ts','conception-night-observer.test.ts','pregnancy.test.ts','simcheck-measurement.test.ts'])
   expect(fast).toContain("'src/sim/__tests__/"+file+"'");
 });
});
