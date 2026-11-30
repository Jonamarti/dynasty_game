import { readFileSync,writeFileSync } from 'node:fs';
const [mode,beforePath,afterPath,out] = process.argv.slice(2);
const a=JSON.parse(readFileSync(beforePath,'utf8')), b=JSON.parse(readFileSync(afterPath,'utf8'));
let report;
const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
if(mode==='trace'){
  if(a.initial!==b.initial || a.final!=='7aabc27f') throw Error('Replay control mismatch: '+JSON.stringify([a.initial,b.initial,a.final,b.final]));
  if(a.frames.length!==3000 || b.frames.length!==3000) throw Error('Incomplete trace');
  function first(field,project){
    for(let i=0;i<a.frames.length;i++){
      const x=a.frames[i],y=b.frames[i]; if(x.tick!==y.tick) throw Error('Tick mismatch');
      const left=x[field],right=y[field];
      for(let j=0;j<Math.max(left.length,right.length);j++){
        if(!equal(project(left[j]),project(right[j]))) return {tick:x.tick,index:j,before:left[j]??null,after:right[j]??null};
      }
    }
    return null;
  }
  report={initial:a.initial,baseline:a.final,candidate:b.final,matchesPinned:a.final===b.final,
    firstScoreOrTarget:first('scores',x=>x&&({id:x.actor.id,scores:x.scores,food:x.food,larder:x.larder,lamp:x.lamp,takeItem:x.takeItem})),
    firstActorState:first('people',x=>x),
    firstPhysicalActorState:first('people',x=>{if(!x)return x;const {item,itemCount,...rest}=x;return rest;})};
}else if(mode==='cohort'){
  if(a.scenario!==b.scenario || !equal(a.seeds,b.seeds) || a.rows.length!==8 || b.rows.length!==8) throw Error('Incomplete or unmatched cohort');
  const fields=['alive','births','actorDays','meanHunger','accessibleActorDays','storeFoodUnitDays','withdrawn','stored'];
  const pairs=a.rows.map((x,i)=>{
    const y=b.rows[i];
    if(x.seed!==y.seed||x.steps!==y.steps||x.initial!==y.initial)throw Error('Mismatched paired world');
    return {seed:x.seed,steps:x.steps,initial:x.initial,before:x,after:y};
  });
  const sum=(rows,fn)=>rows.reduce((s,x)=>s+fn(x),0);
  const summary=rows=>({seeds:rows.length,extinctions:rows.filter(x=>x.alive===0).length,
    alive:sum(rows,x=>x.alive),births:sum(rows,x=>x.births),
    starvation:sum(rows,x=>x.deaths.starvation??0),
    allDeaths:sum(rows,x=>Object.values(x.deaths).reduce((s,n)=>s+n,0)),
    meanHunger:sum(rows,x=>(x.meanHunger??0)*x.actorDays)/Math.max(1,sum(rows,x=>x.actorDays)),
    accessibleActorDayFraction:sum(rows,x=>x.accessibleActorDays)/Math.max(1,sum(rows,x=>x.actorDays)),
    withdrawn:sum(rows,x=>x.withdrawn),
    takeStops:sum(rows,x=>Object.values(x.takeStops).reduce((s,n)=>s+n,0))});
  report={scenario:a.scenario,summary:{before:summary(a.rows),after:summary(b.rows)},
    pairedDeltas:pairs.map(p=>({seed:p.seed,...Object.fromEntries(fields.map(k=>[k,p.before[k]===null||p.after[k]===null?null:p.after[k]-p.before[k]]))})),pairs};
}else throw Error('Unknown mode');
writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log('PAIRED_RESULT '+JSON.stringify(mode==='trace'?report:{scenario:report.scenario,summary:report.summary,pairedDeltas:report.pairedDeltas}));
