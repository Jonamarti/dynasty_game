import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const load=name=>JSON.parse(readFileSync(dir+'/'+name+'.json','utf8'));
const c=load('control-yes'),n=load('natural-no'),v=load('natural-yes');
const expected={'1':'662f1c4a','2':'36514af2','3':'a4c94238'};
assert.equal(c.pin,expected[seed],'exact #228 control must reproduce');
assert.equal(c.initial,n.initial);
function parity(a,b) {
  for(const key of ['initial','final','pin','samples','report','max','alive'])
    assert.deepEqual(a[key],b[key],'observer changed '+key);
}
function report(x) {
  const applied=x.events.filter(e=>e.kind==='decision'&&e.applied);
  for(const e of applied) {
    assert.equal(e.intakeWake,'thirsty');assert(e.hasIntakeAnswer);
    assert(e.water);assert.equal(e.order,null);assert.equal(e.prior,'idle');
    assert(e.decisionPool.every(r=>['drink','eat'].includes(r.id)));
    assert(['drink','eat'].includes(e.action));
  }
  const fresh=x.events.filter(e=>e.kind==='fresh');
  for(const f of fresh) assert(f.before>f.after && f.before-f.after<=6.000000001);
  const follows=applied.filter(e=>e.action==='drink').map(e=>{
    const f=fresh.find(f=>f.actor===e.actor&&f.tick>=e.tick&&f.tick<=e.tick+120);
    return {actor:e.actor,tick:e.tick,firstFreshTick:f?.tick??null};
  });
  return {pin:x.pin,alive:x.alive,applied:applied.length,
    drinkChoices:follows.length,withFreshWithin120:follows.filter(f=>f.firstFreshTick!==null).length,
    freshTicks:fresh.length,firstApplied:applied[0]??null};
}
parity(n,v);
let witness=null;
if(seed==='2') {
  const w0=load('witness-no'),w=load('witness-yes');
  parity(w0,w);
  assert.equal(w.initial,c.initial);
  const prefix=x=>x.samples.filter(s=>s.tick<=701);
  assert(prefix(c).some(s=>s.tick===701),'missing pre-decision checkpoint');
  assert.deepEqual(prefix(c),prefix(w));
  const decision=x=>x.events.find(e=>e.kind==='decision'&&e.actor===1&&e.tick===702);
  const old=decision(c),next=decision(w);
  assert(old&&next,'missing historical witness');
  assert.equal(old.action,'wander');assert.equal(old.preferredDrive,'home');
  assert.equal(old.decisionPool.length,1);assert.equal(old.decisionPool[0].id,'wander');
  for(const key of ['needs','pressures','raw','allowed','viable','water'])
    assert.deepEqual(old[key],next[key],'witness input diverged: '+key);
  assert.equal(next.applied,true);assert.equal(next.action,'drink');
  assert.equal(w.events.filter(e=>e.applied).length,1);
  const firstFresh=w.events.find(e=>e.kind==='fresh'&&e.actor===1&&e.tick>=702&&e.tick<=822);
  witness={old,next,firstFresh:firstFresh??null,report:report(w)};
}
const result={seed,control:{pin:c.pin,alive:c.alive},natural:report(v),
  firstDifferentSample:c.samples.find((s,i)=>s.hash!==v.samples[i]?.hash)?.tick??null,witness,
  note:'Same-build observer parity, not R13 approval. Following fresh event within 120 ticks does not prove uninterrupted route or downstream survival. No production changes.'};
console.log(JSON.stringify(result));
