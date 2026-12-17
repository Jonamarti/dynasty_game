import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [dir]=process.argv.slice(2),read=name=>JSON.parse(readFileSync(dir+'/'+name+'.json','utf8'));
const c=read('clean'),o=read('observed');assert.equal(c.arm,o.arm);assert.equal(c.rows.length,8);assert.equal(o.rows.length,8);
const sum=(a,f)=>a.reduce((n,r)=>n+f(r),0);
const rows=o.rows.map((r,i)=>{
 const b=c.rows[i];assert.equal(b.label,r.label);
 for(const k of ['prepared','initial','final','samples','report','max','alive','finalState'])assert.deepEqual(b[k],r[k],r.label+' observer changed '+k);
 const d=r.decisions,t=r.trace;
 const byAction={},stops={};
 for(const x of d)byAction[x.chosen]=(byAction[x.chosen]??0)+1;
 for(const x of t)for(const s of x.stops){const k=x.before.action+':'+s.kind+':'+s.reason;stops[k]=(stops[k]??0)+1;}
 const firstInside=t.find(x=>x.afterPhysical.inside&&x.afterPhysical.admitted);
 const firstFresh=t.find(x=>x.events.drink_fresh>0);
 const firstMeal=r.mealEvents[0];
 const sameTickMatches=d.filter(x=>t.some(y=>y.tick===x.tick&&y.before.action===x.after.action)).length;
 const noRecoveryExit=t.filter(x=>['sleep','rest','shelter'].includes(x.before.action)&&x.after.action==='idle'&&
  x.before.x===x.after.x&&x.before.y===x.after.y&&
  x.events.sleeping+x.events.sleeping_open+x.events.sleeping_furniture+x.events.rest+x.events.sheltering===0);
 return {label:r.label,prepared:r.prepared,firstChoice:d[0],choices:byAction,sameTickMatches,
  choiceCount:d.length,executions:t.length,stops,
  insideTicks:t.filter(x=>x.afterPhysical.inside&&x.afterPhysical.admitted).length,firstInsideTick:firstInside?.tick??null,
  shelteredOutsideTicks:sum(t.filter(x=>!x.afterPhysical.inside),x=>x.events.sheltering),
  sleepTicks:sum(t,x=>x.events.sleeping+x.events.sleeping_open+x.events.sleeping_furniture),
  restTicks:sum(t,x=>x.events.rest),freshTicks:sum(t,x=>x.events.drink_fresh),firstFreshTick:firstFresh?.tick??null,
  mealEvents:r.mealEvents.length,firstMeal:firstMeal??null,
  stationaryNoRecoveryExits:noRecoveryExit.length,
  sameActionReselections:noRecoveryExit.filter(x=>d.some(y=>y.tick===x.tick+1&&y.chosen===x.before.action)).length,
  finalNeeds:r.finalState.needs,alive:r.alive,shadowTotals:r.shadow.totals,thermalTotals:r.shadow.thermalTotals};
});
const result={arm:c.arm,parity:true,rows,note:'Prepared full-clock detailed worlds with natural choices and actual executor. No staged resource does not imply no natural answer; different histories are not causal estimates. No approval or historical reference update.'};
writeFileSync(dir+'/summary.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({arm:c.arm,parity:true,rows:rows.map(r=>({label:r.label,first:r.firstChoice.chosen,choices:r.choices,inside:r.insideTicks,
 outsideSheltering:r.shelteredOutsideTicks,fresh:r.freshTicks,meals:r.mealEvents,exits:r.stationaryNoRecoveryExits,reselect:r.sameActionReselections,
 stops:r.stops,alive:r.alive}))}));
