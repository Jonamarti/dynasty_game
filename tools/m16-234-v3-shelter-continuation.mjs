import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

const [mode, root]=process.argv.slice(2);
assert(root);
const labels=['thirsty-inside','thirsty-inside-low-cold','thirsty-doorway',
 'both-inside','both-doorway','no-staged-intake'];
const prefixTicks=80, ticks=160;
if (mode==='prepare') {
 const input=readFileSync(join(root,'lab/tools/m16-234-v2-arbitration-comparison.mjs'),'utf8');
 assert.equal(createHash('sha256').update(input).digest('hex'),
  '2d249db845852f4c7566513d47931e037c0177fd41f752b7ca5947b83b222fd0');
 const edit=(s,a,b)=>{
   assert.equal(s.split(a).length,2,'missing or ambiguous harness insertion point');
   return s.replace(a,b);
 };
 const a=edit(input,'for(let i=0;i<80;i++){',`for(let i=0;i<${ticks};i++){`);
 const b=edit(a,'const before=observing?state(p):null;',`const before=observing?state(p):null;
   if(i===${prefixTicks}&&observing){
     effects.detach();decisions.detach();
     decisions=traceApi.attachDecisionTrace(p);effects=physicalApi.attachPhysicalTrace(p);
   }
   const movementBefore=i>=${prefixTicks}?captureMovement(p,site,sim):null;`);
 const c=edit(b,'frames.push({tick:sim.time.tick,before,after:state(p),...d,...e,...g});',
   `frames.push({tick:sim.time.tick,before,after:state(p),...d,...e,...g,
    ...(i>=${prefixTicks}?{movementBefore,movementAfter:captureMovement(p,site,sim)}:{})});`);
 const instrumented=edit(c,'const rows=[];\nfor(const spec of scenes){',`const captureMovement=(p,site,sim)=>({
   pathCount:p.pathCount,pathAt:p.pathAt,actionTimer:p.actionTimer,
   actualInside:houseInteriorContains(site,p.x,p.y),
   hostHasRoom:hasRoomFor(site,p,sim.peopleHash),
   nextWaypoint:p.pathAt<p.pathCount?Array.from(p.path.subarray(p.pathAt*2,p.pathAt*2+2)):null,
   targetBuildingId:p.targetBuildingId,
 });
 const labels=${JSON.stringify(labels)};
 const rows=[];
 for(const spec of scenes.filter(s=>labels.includes(s.label))){`);
 writeFileSync(join(root,'candidate/tools/m16-234-v3-shelter-continuation-harness.mjs'),instrumented);
} else {
 assert.equal(mode,'compare');
 const read=(...p)=>JSON.parse(readFileSync(join(root,...p),'utf8'));
 const base=read('control','candidate-union-observed.json'), longer=read('out','extended.json');
 assert.equal(base.mode,'union-observed');assert.equal(longer.mode,base.mode);
 assert.equal(longer.rows.length,labels.length);
 assert.deepEqual(longer.rows.map(r=>r.spec.label).sort(),[...labels].sort());
 const summary=[];
 for (const row of longer.rows) {
   const label=row.spec.label, old=base.rows.find(r=>r.spec.label===label);
   assert(old);assert.equal(row.samples.length,ticks+1);assert.equal(row.frames.length,ticks);
   assert.deepEqual(row.spec,old.spec,label+' specification');
   assert.deepEqual(row.prepared,old.prepared,label+' prepared state');
   assert.deepEqual(row.samples.slice(0,prefixTicks+1),old.samples,label+' checkpoint prefix');
   assert.deepEqual(row.frames.slice(0,prefixTicks),old.frames,label+' observed prefix');
   const own=(f,kind)=>f.effects.filter(e=>e.kind===kind&&e.subjectId===row.prepared.actor);
   const drank=row.frames.filter(f=>own(f,'water').some(e=>e.source==='fresh'));
   const first=drank[0],lastInitial=drank.findLast(f=>f.tick<=row.prepared.tick+prefixTicks);
   const nextDrink=drank.find(f=>f.tick>row.prepared.tick+prefixTicks);
   const post=lastInitial?row.frames.filter(f=>f.tick>lastInitial.tick&&(!nextDrink||f.tick<nextDrink.tick)):[];
   const covered=post.find(f=>own(f,'thermal_update').some(e=>e.buildingShelter>0));
   const observedInside=post.find(f=>f.movementAfter?.actualInside);
   const travelStops=post.filter(f=>!covered||f.tick<=covered.tick).flatMap(f=>
     own(f,'stop_notice').filter(e=>e.targetBuildingId===row.prepared.house)
       .map(e=>({tick:f.tick,why:e.reason,action:e.action,moved:Math.hypot(f.after.x-f.before.x,f.after.y-f.before.y),
         waypoint:f.movementAfter?.nextWaypoint??null,coord:[f.after.x,f.after.y]})));
   const outcome={label,firstFreshTick:first?.tick??null,lastInitialFreshTick:lastInitial?.tick??null,
      firstBuildingProtectionAfterIntake:covered?.tick??null,
      firstObservedInsideAfterTick80:observedInside?.tick??null,
      moreFreshAfterTick80:nextDrink?.tick??null,travelStops,
      final:{tick:row.frames.at(-1).tick,alive:row.final.alive,x:row.final.x,y:row.final.y,
       cold:row.final.needs.cold,inside:row.frames.at(-1).movementAfter.actualInside}};
   summary.push(outcome);console.log('SHELTER_RETURN '+JSON.stringify(outcome));
 }
 writeFileSync(join(root,'out/summary.json'),JSON.stringify(summary,null,2)+'\n');
}
