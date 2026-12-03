/** CI reference-advance contract. Does not auto-pin or declare evidence true. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {readReviewHistory,requireAppend,validateReferenceAdvance,verifyObservedReference,verifyReviewScope} from './matrix-reference-review-lib.ts';
const baseline='fixtures/matrix-baseline.json';
const frozen='fixtures/matrix-historical-m16.json';
const ledger='fixtures/matrix-reference-reviews.json';
const catalog='fixtures/matrix-check-classification.json';
const HISTORICAL_BLOB='1fe6884aa3ad890e98564be0a6bec20995b0b61f';
const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
const parse=(s:string):unknown=>JSON.parse(s);
const current=(path:string)=>readFileSync(path,'utf8');
const previous=(commit:string,path:string)=>git('show',commit+':'+path);
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const ancestor=(a:string,b:string)=>{git('merge-base','--is-ancestor',a,b);};
try{
 const args=process.argv.slice(2).filter(x=>x!=='--');
 const [matrix,details,shardText]=args;
 const m=/^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(shardText??'');
 if(args.length!==3||!matrix||!details||!m)throw Error('Usage: matrix:reference-review -- <actual.json> <details.json> <part/total>');
 const shard={part:Number(m[1]),total:Number(m[2])};
 if(!Number.isSafeInteger(shard.part)||!Number.isSafeInteger(shard.total)||shard.part>shard.total)throw Error('Invalid shard');
 const head=git('rev-parse','HEAD').trim();
 const base=process.env.MATRIX_REVIEW_BASE||git('rev-parse','refs/remotes/origin/master').trim();
 if(!/^[a-f0-9]{40}$/.test(base))throw Error('Invalid control commit');
 ancestor(base,head);
 // Preserve the actual original blob, not a mutable pointer named historical.
 if(git('hash-object',frozen).trim()!==HISTORICAL_BLOB)throw Error('Frozen M16 historical matrix changed');
 const before=previous(base,baseline),after=current(baseline);
 const exists=(commit:string,path:string)=>git('ls-tree','-r','--name-only',commit,'--',path).trim()===path;
 const hasOldLedger=exists(base,ledger);
 if(!hasOldLedger&&git('rev-parse',base+':'+baseline).trim()!==HISTORICAL_BLOB)throw Error('Cannot bootstrap review history from a different historical reference');
 const oldHistory=hasOldLedger?readReviewHistory(parse(previous(base,ledger))):[];
 const history=readReviewHistory(parse(current(ledger)));
 const changed=before!==after;
 const review=requireAppend(oldHistory,history,changed);
 if(!review){console.log('Reference unchanged; historical matrix and review history intact.');}
 else{
  ancestor(base,review.sourceCommit);ancestor(review.sourceCommit,head);
  if(previous(review.sourceCommit,baseline)!==before)throw Error('Source run did not use the prior reference');
  if(previous(review.sourceCommit,catalog)!==current(catalog))throw Error('Classification changed since evidence run');
  // A reference follow-up must contain exactly the tested gameplay, fixtures,
  // tooling, runtime and workflows. Only documentation and the two reference
  // records may differ from the actual source run.
  const modified=git('diff','--name-only',review.sourceCommit,head).trim().split('\n').filter(Boolean);
  verifyReviewScope(review,{controlCommit:base,beforeSha256:digest(before),afterSha256:digest(after),changedPaths:modified});
  const validated=validateReferenceAdvance(parse(before),parse(after),parse(current(catalog)),review);
  verifyObservedReference(validated.after,parse(current(matrix)),parse(current(details)),review,shard);
  console.log('Structurally complete reference review: '+validated.adverse.length+' individual transitions; exact replay confirmed in shard '+shardText+'. Human evidence review remains required.');
 }
}catch(error){
 console.error('Reference review rejected: '+String(error));process.exitCode=2;
}
