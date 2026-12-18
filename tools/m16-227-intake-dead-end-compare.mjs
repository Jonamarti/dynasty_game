/** #227 — paired exact-build comparison. Changed behavior is evidence, not
 * acceptance of a production policy or permission to advance historical pins. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];assert(dir);
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const c=read('control-clean'),co=read('control-observed'),r=read('retry-clean'),ro=read('retry-observed');
function parity(a,b){
 assert.equal(a.rows.length,14);assert.equal(b.rows.length,14);
 for(let i=0;i<14;i++){
  const x=a.rows[i],y=b.rows[i];
  for(const key of ['spec','prepared','samples','final','telemetry','max'])
   assert.deepEqual(x[key],y[key],key+' '+x.spec.label);
  assert.equal(y.frames.length,80);
 }
}
parity(c,co);parity(r,ro);
function summarize(row){
 let restIntakeStops=0,meal=0,mealUnits=0,fresh=0,reliefH=0,reliefT=0,recovery=0,applications=0;
 const choices={},stops={},witnesses=[];
 for(const f of row.frames){
  for(const d of f.decisions){
   choices[d.chosen??'null']=(choices[d.chosen??'null']??0)+1;
   if(d.labRetryReason!==null){
    applications++;
    assert(d.allowed===null&&!d.atChoice.isPlayer&&d.atChoice.order===null&&d.atChoice.action==='idle');
    assert(d.labOriginalPool.length>0&&d.labOriginalPool.every(i=>['sleep','rest'].includes(d.rows[i].action)));
    assert(d.rows.filter(x=>x.inFinalPool).every(x=>x.permitted&&['eat','drink'].includes(x.action)));
    assert(['drink','eat'].includes(d.chosen),'retry must select an actual intake row');
    witnesses.push({tick:d.tick,reason:d.labRetryReason,chosen:d.chosen,rows:d.rows.filter(x=>x.inFinalPool||d.labOriginalPool.includes(x.rowIndex)),
     needs:d.atChoice.needs,target:d.afterThink?.target});
   }
  }
  for(const e of f.effects){
   if(e.kind==='meal'&&e.subjectId===row.prepared.actor){meal++;mealUnits+=e.amount;reliefH+=e.before.hunger-e.after.hunger;reliefT+=e.before.thirst-e.after.thirst;}
   if(e.kind==='water'&&e.source==='fresh'){fresh++;reliefT+=e.thirstBefore-e.thirstAfter;}
   if(e.kind==='fatigue_recovery')recovery+=e.fatigueBefore-e.fatigueAfter;
   if(e.kind==='stop_notice'){
    const key=e.action+'/'+e.reason;stops[key]=(stops[key]??0)+1;
    if(['sleep','rest'].includes(e.action)&&['hungry','thirsty'].includes(e.reason))restIntakeStops++;
   }
  }
 }
 return {applications,choices,stops,restIntakeStops,meal,mealUnits,fresh,reliefH,reliefT,recovery,final:row.final.needs,alive:row.final.alive,witnesses};
}
const rows=[];
for(let i=0;i<14;i++){
 const a=co.rows[i],b=ro.rows[i];assert.deepEqual(a.spec,b.spec);assert.deepEqual(a.prepared,b.prepared);
 const control=summarize(a),retry=summarize(b);assert.equal(control.applications,0);
 rows.push({scene:a.spec.label,control,retry,finalHashesEqual:a.samples.at(-1).hash===b.samples.at(-1).hash});
}
const total=rows.reduce((n,x)=>n+x.retry.applications,0);
assert(total>0,'candidate never exercised: no conclusion');
writeFileSync(join(dir,'summary.json'),JSON.stringify({pairedScenes:14,totalApplications:total,rows},null,2)+'\n');
console.log('PARITY: 14/14 scenes in both arms, exact same-arm checkpoints every tick and ordinary telemetry.');
for(const row of rows)console.log(JSON.stringify({scene:row.scene,control:{...row.control,witnesses:undefined},retry:{...row.retry,witnesses:undefined},firstRetry:row.retry.witnesses[0]??null,finalHashesEqual:row.finalHashesEqual}));
console.log('No new R13 pins, no demographic claim, no production merge.');
