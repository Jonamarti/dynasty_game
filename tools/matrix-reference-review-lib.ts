/** Review an intentional history change without waiving a mechanics failure.
 * The current accepted reference can move only to a fully observed matrix.
 * This validator checks scope and evidence consistency; people review the explanation. */
import {compareScenarioMatrices,isBaselineRegression,parseScenarioMatrix,validateMatrixCoverage,type ScenarioMatrixRecord} from './baseline-diff-lib.ts';
import {validateClassification} from './matrix-classification-lib.ts';

type Status='passed'|'failed'|'na';
type ReviewEntry={scenario:string;check:string;from:Status;to:Status;detail:string;explanation:string;
  capabilityEvidence:string;causalEvidence:string;replacementCoverage?:string};
export type ReferenceReview={controlCommit:string;sourceCommit:string;controlRun:string;sourceRun:string;
  beforeSha256:string;afterSha256:string;entries:ReviewEntry[]};
const record=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const status=(x:unknown):x is Status=>x==='passed'||x==='failed'||x==='na';
// A reference to actual evidence, not proof by itself. Reviewers must read it.
const evidence=(x:unknown):x is string=>typeof x==='string'&&/^https:\/\/github\.com\/Jonamarti\/dynasty_game\/(actions\/runs\/[1-9][0-9]*(?:\/job\/[1-9][0-9]*)?|blob\/[a-f0-9]{40}\/[^\s]+|pull\/[1-9][0-9]*#issuecomment-[1-9][0-9]*)$/.test(x);
const sha=(x:unknown,n:number)=>typeof x==='string'&&new RegExp('^[a-f0-9]{'+n+'}$').test(x);
const run=(x:unknown)=>typeof x==='string'&&/^[1-9][0-9]*$/.test(x);
const key=(scenario:string,check:string)=>JSON.stringify([scenario,check]);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

export function readReviewHistory(input:unknown):ReferenceReview[]{
 if(!record(input)||input.schema!==1||!Array.isArray(input.reviews))throw Error('Invalid review history');
 for(const item of input.reviews){
  if(!record(item)||!sha(item.controlCommit,40)||!sha(item.sourceCommit,40)||!run(item.controlRun)||!run(item.sourceRun)||
     !sha(item.beforeSha256,64)||!sha(item.afterSha256,64)||!Array.isArray(item.entries))throw Error('Invalid reference review');
  for(const entry of item.entries){
   if(!record(entry)||!nonempty(entry.scenario)||!nonempty(entry.check)||
      !status(entry.from)||!status(entry.to)||
      !nonempty(entry.detail)||!nonempty(entry.explanation)||!evidence(entry.capabilityEvidence)||!evidence(entry.causalEvidence)||
      (entry.replacementCoverage!==undefined&&!nonempty(entry.replacementCoverage)))throw Error('Invalid review entry');
  }
 }
 return input.reviews as ReferenceReview[];
}

/** Existing accepted history is inherited, not re-approved on every commit.
 * Only one new review can be appended in a reference-advancing change. */
export function requireAppend(before:ReferenceReview[],after:ReferenceReview[],referenceChanged:boolean):ReferenceReview|null{
 if(after.length!==before.length+(referenceChanged?1:0)||
    !same(after.slice(0,before.length),before))throw Error('Review history must be append-only and match reference advancement');
 return referenceChanged?after[after.length-1]!:null;
}

export function validateReferenceAdvance(beforeInput:unknown,afterInput:unknown,catalogInput:unknown,review:ReferenceReview){
 const before=parseScenarioMatrix(beforeInput),after=parseScenarioMatrix(afterInput);
 const coverage=validateMatrixCoverage(before,after);
 if(coverage.length)throw Error('Reference coverage: '+coverage.join('; '));
 if(!same(before.map(r=>r.name),after.map(r=>r.name)))throw Error('Scenario order changed');
 const catalog=validateClassification(catalogInput,before);
 const adverse=compareScenarioMatrices(before,after).filter(t=>isBaselineRegression([t]))
   .flatMap(t=>t.checks.map(check=>({scenario:t.scenario,check,from:t.from,to:t.to,layer:catalog.get(check)!.layer})));
 const expected=new Map(adverse.map(r=>[key(r.scenario,r.check),r]));
 const seen=new Set<string>();
 for(const e of review.entries){
  const k=key(e.scenario,e.check),row=expected.get(k);
  if(seen.has(k)||!row||row.from!==e.from||row.to!==e.to)throw Error('Unexpected, duplicate or wrong review transition: '+e.scenario+'/'+e.check);
  seen.add(k);
  // A true conditional-rule failure (e.g. known poison consumed) cannot be
  // explained away as an outcome. Nor can required capability/integrity or perf.
  if(row.layer==='integrity'||row.layer==='controlled-capability'||row.layer==='performance'||
      (row.layer==='conditional-capability'&&row.to==='failed'))
   throw Error('Non-reviewable mechanism transition: '+e.scenario+'/'+e.check);
  if(row.to==='na'&&!nonempty(e.replacementCoverage))throw Error('Lost coverage requires independent controlled replacement: '+e.scenario+'/'+e.check);
 }
 for(const r of adverse)if(!seen.has(key(r.scenario,r.check)))throw Error('Unreviewed transition: '+r.scenario+'/'+r.check);
 return {before,after,adverse};
}

/** Validate the evidence scope against Git-derived facts, never author claims.
 * Git ancestry, original reference blob and frozen catalog are checked by CLI. */
export function verifyReviewScope(review:ReferenceReview,facts:{controlCommit:string;beforeSha256:string;afterSha256:string;changedPaths:readonly string[]}){
 if(review.controlCommit!==facts.controlCommit)throw Error('Review control is stale; repeat comparison against current base');
 if(review.beforeSha256!==facts.beforeSha256||review.afterSha256!==facts.afterSha256)throw Error('Reviewed matrix digest mismatch');
 for(const path of facts.changedPaths)if(path!=='fixtures/matrix-baseline.json'&&path!=='fixtures/matrix-reference-reviews.json'&&!path.startsWith('docs/'))throw Error('Code changed since reviewed source: '+path);
}

/** Reference advancement is only valid if this exact checked-out code actually
 * produces the submitted accepted reference, including every improvement/NA.
 * Each shard checks its entire inventory and every reviewed measured detail. */
export function verifyObservedReference(reference:readonly ScenarioMatrixRecord[],actualInput:unknown,detailsInput:unknown,
 review:ReferenceReview,shard:{part:number;total:number}){
 const actual=parseScenarioMatrix(actualInput);
 const errors=validateMatrixCoverage(reference,actual,shard);
 if(errors.length)throw Error('Observed coverage: '+errors.join('; '));
 const expected=reference.filter((_,i)=>i%shard.total===shard.part-1);
 if(compareScenarioMatrices(expected,actual).length)throw Error('Observed statuses differ from submitted reference');
 if(!record(detailsInput)||detailsInput.version!==1||!Array.isArray(detailsInput.scenarios))throw Error('Invalid observed measurements');
 const rows=new Map<string,Map<string,{status:unknown;detail:unknown}>>();
 for(const scenario of detailsInput.scenarios){
  if(!record(scenario)||!nonempty(scenario.name)||!Array.isArray(scenario.checks)||rows.has(scenario.name))throw Error('Invalid or duplicate measurement scenario');
  const checks=new Map<string,{status:unknown;detail:unknown}>();
  for(const check of scenario.checks){
   if(!record(check)||!nonempty(check.id)||checks.has(check.id))throw Error('Invalid or duplicate measurement check');
   checks.set(check.id,{status:check.status,detail:check.detail});
  }
  rows.set(scenario.name,checks);
 }
 const names=new Set(expected.map(r=>r.name));
 for(const e of review.entries.filter(e=>names.has(e.scenario))){
  const observation=rows.get(e.scenario)?.get(e.check);
  if(!observation||observation.status!==e.to||observation.detail!==e.detail)
   throw Error('Reviewed measurement changed: '+e.scenario+'/'+e.check);
 }
}
