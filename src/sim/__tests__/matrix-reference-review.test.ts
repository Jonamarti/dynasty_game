import {describe,expect,it} from 'vitest';
import {readReviewHistory,requireAppend,validateReferenceAdvance,verifyObservedReference,verifyReviewScope,type ReferenceReview} from '../../../tools/matrix-reference-review-lib.ts';
const before=[{name:'world',passed:['invariant','capability','poison','population','food','pregnancy','budget'],failed:[],na:['other']}];
const after=[{name:'world',passed:['invariant','capability','poison','budget'],failed:['population'],na:['food','pregnancy','other']}];
const cat={schema:1,mode:'classification-only',reference:'a'.repeat(40),checks:[
 ['invariant','integrity'],['capability','controlled-capability'],['poison','conditional-capability'],['population','emergence'],
 ['food','interaction'],['pregnancy','conditional-capability'],['budget','performance'],['other','interaction']
].map(([id,layer])=>({id,layer,domain:'fixture',rationale:'test'}))};
const review:ReferenceReview={controlCommit:'b'.repeat(40),sourceCommit:'c'.repeat(40),controlRun:'123',sourceRun:'456',
 beforeSha256:'d'.repeat(64),afterSha256:'e'.repeat(64),entries:[
 {scenario:'world',check:'population',from:'passed',to:'failed',detail:'5 alive',explanation:'Trace shows distinct mortality mechanism',capabilityEvidence:'https://github.com/Jonamarti/dynasty_game/actions/runs/456',causalEvidence:'https://github.com/Jonamarti/dynasty_game/actions/runs/457'},
 {scenario:'world',check:'food',from:'passed',to:'na',detail:'no demand',explanation:'No opportunities',capabilityEvidence:'https://github.com/Jonamarti/dynasty_game/actions/runs/456',causalEvidence:'https://github.com/Jonamarti/dynasty_game/actions/runs/457',replacementCoverage:'controlled action'},
 {scenario:'world',check:'pregnancy',from:'passed',to:'na',detail:'no pregnancy',explanation:'No conceptions',capabilityEvidence:'https://github.com/Jonamarti/dynasty_game/actions/runs/456',causalEvidence:'https://github.com/Jonamarti/dynasty_game/actions/runs/457',replacementCoverage:'controlled pregnancy fixture'}
]};
const measurements=(a:typeof after)=>({version:1,scenarios:a.map(r=>({name:r.name,checks:
 (['passed','failed','na'] as const).flatMap(status=>r[status].map(id=>({id,status,detail:review.entries.find(x=>x.check===id)?.detail??'measured'})))}))});
describe('reviewed reference advancement',()=>{
 it('permits only explicitly reviewed outcomes and replacement coverage',()=>{
  const parsed=readReviewHistory({schema:1,reviews:[review]});
  expect(validateReferenceAdvance(before,after,cat,parsed[0]!).adverse).toHaveLength(3);
  expect(requireAppend([],parsed,true)).toEqual(review);
  expect(requireAppend(parsed,parsed,false)).toBeNull();
 });
 it('rejects an unreviewed outcome, stale status, duplicate or invented transition',()=>{
  for(const entries of [review.entries.slice(1),[...review.entries,review.entries[0]!],
   review.entries.map((x,i)=>i===0?{...x,from:'na' as const}:x),
   [...review.entries,{...review.entries[0]!,check:'other'}]]){
   expect(()=>validateReferenceAdvance(before,after,cat,{...review,entries})).toThrow();
  }
 });
 it('will not waive actual conditional-rule failures, integrity, controlled capability, or performance',()=>{
  for(const check of ['invariant','capability','poison','budget']){
   const changed=[{...after[0]!,passed:after[0]!.passed.filter(x=>x!==check),failed:[...after[0]!.failed,check]}];
   const r={...review,entries:[...review.entries,{...review.entries[0]!,check}]};
   expect(()=>validateReferenceAdvance(before,changed,cat,r)).toThrow(/Non-reviewable/);
  }
 });
 it('does not count missing fixture coverage as success',()=>{
  const changed=[{...after[0]!,passed:after[0]!.passed.filter(x=>x!=='capability'),na:[...after[0]!.na,'capability']}];
  const r={...review,entries:[...review.entries,{...review.entries[1]!,check:'capability'}]};
  expect(()=>validateReferenceAdvance(before,changed,cat,r)).toThrow(/Non-reviewable/);
  expect(()=>validateReferenceAdvance(before,after,cat,{...review,entries:review.entries.map(x=>({...x,replacementCoverage:undefined}))})).toThrow(/Lost coverage/);
 });
 it('protects prior reviews and forbids new evidence without changing the reference',()=>{
  expect(()=>requireAppend([review],[],false)).toThrow();
  expect(()=>requireAppend([], [review],false)).toThrow();
  expect(()=>requireAppend([review],[{...review,sourceRun:'999'},review],true)).toThrow();
  expect(()=>readReviewHistory({schema:1,reviews:[{...review,entries:[{...review.entries[0]!,causalEvidence:''}]}]})).toThrow();
 });
 it('invalidates a pending review if the base, reference bytes or tested implementation changed',()=>{
  const facts={controlCommit:review.controlCommit,beforeSha256:review.beforeSha256,afterSha256:review.afterSha256,
   changedPaths:['fixtures/matrix-baseline.json','fixtures/matrix-reference-reviews.json','docs/bugs.md']};
  expect(()=>verifyReviewScope(review,facts)).not.toThrow();
  expect(()=>verifyReviewScope(review,{...facts,controlCommit:'f'.repeat(40)})).toThrow(/stale/);
  expect(()=>verifyReviewScope(review,{...facts,afterSha256:'f'.repeat(64)})).toThrow(/digest/);
  for(const path of ['src/sim/ai/Brain.ts','fixtures/switches-off.json','tools/simcheck.ts','.github/workflows/ci.yml']){
   expect(()=>verifyReviewScope(review,{...facts,changedPaths:[...facts.changedPaths,path]})).toThrow(/Code changed/);
  }
  expect(()=>readReviewHistory({schema:1,reviews:[{...review,entries:[{...review.entries[0]!,capabilityEvidence:'trust me'}]}]})).toThrow();
 });
 it('requires exact observed status, complete shard, and exact reviewed measurement',()=>{
  expect(()=>verifyObservedReference(after,after,measurements(after),review,{part:1,total:1})).not.toThrow();
  expect(()=>verifyObservedReference(after,before,measurements(before),review,{part:1,total:1})).toThrow(/statuses/);
  expect(()=>verifyObservedReference(after,[],{version:1,scenarios:[]},review,{part:1,total:1})).toThrow(/coverage/);
  const d=measurements(after);d.scenarios[0]!.checks.find(x=>x.id==='population')!.detail='different';
  expect(()=>verifyObservedReference(after,after,d,review,{part:1,total:1})).toThrow(/measurement changed/);
 });
});
