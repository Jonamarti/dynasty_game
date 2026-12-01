import { readFileSync,writeFileSync } from 'node:fs';
const [mode,ap,bp,out,planPath]=process.argv.slice(2);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const a=read(ap),b=read(bp);
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
if(a.name!==b.name||a.seed!==b.seed||a.steps!==b.steps||a.initial!==b.initial)throw Error('Mismatched initial scenarios/checkpoints: '+JSON.stringify([a.initial,b.initial]));
const fields=['scores','people','stocks'];
if(mode==='plan'){
 if(a.frames.length!==a.steps||b.frames.length!==b.steps)throw Error('Incomplete digest');
 const first={};for(const field of fields){
  first[field]=null;
  for(let i=0;i<a.frames.length;i++){const x=a.frames[i],y=b.frames[i];if(x.step!==y.step||x.tick!==y.tick)throw Error('Tick mismatch');if(x[field]!==y[field]){first[field]={step:x.step,tick:x.tick,before:x[field],after:y[field]};break;}}
 }
 const windows=[...new Set(Object.values(first).filter(Boolean).flatMap(x=>[-2,-1,0,1,2].map(n=>x.step+n).filter(n=>n>=1&&n<=a.steps)))].sort((x,y)=>x-y);
 const plan={name:a.name,seed:a.seed,initial:a.initial,first,windows,summary:{control:a.summary,candidate:b.summary}};
 writeFileSync(out,JSON.stringify(plan,null,2)+'\n');console.log('TRACE_PLAN '+JSON.stringify(plan));
}else if(mode==='report'){
 const plan=read(planPath);
 const da=read(ap.replace('window.json','digest.json')),db=read(bp.replace('window.json','digest.json'));
 for(const [w,d] of [[a,da],[b,db]]){
  if(w.frames.length!==plan.windows.length)throw Error('Incomplete window');
  for(const f of w.frames){const expected=d.frames[f.step-1];if(f.tick!==expected.tick||fields.some(k=>f[k]!==expected[k]))throw Error('Instrumentation changed replay at '+f.step);}
 }
 const diff=(x,y,project=v=>v)=>{for(let i=0;i<Math.max(x.length,y.length);i++)if(!eq(project(x[i]),project(y[i])))return {index:i,control:x[i]??null,candidate:y[i]??null};return null;};
 const observations={};
 for(const field of fields){const p=plan.first[field];if(!p)continue;
  const x=a.frames.find(f=>f.step===p.step),y=b.frames.find(f=>f.step===p.step);
  if(!x||!y)throw Error('Missing first divergent window');
  let first;
  if(field==='scores')first=diff(x.decisions,y.decisions,v=>v?.decision);
  else if(field==='people')first=diff(x.after.people,y.after.people);
  else first={buildings:diff(x.after.stocks.buildings,y.after.stocks.buildings),piles:diff(x.after.stocks.piles,y.after.stocks.piles)};
  observations[field]={step:p.step,tick:p.tick,first,controlMutations:x.mutations,candidateMutations:y.mutations};
 }
 const report={...plan,observations,replayConfirmed:true};
 writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log('TRACE_RESULT '+JSON.stringify(report));
}else throw Error('Unknown mode');
