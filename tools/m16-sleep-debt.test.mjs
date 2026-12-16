import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceSleep,createSleepState,sleepSignals,POLICY} from './m16-sleep-debt.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const awake=(s,h,effort=0)=>advanceSleep(s,h,{phase:'awake',effort}).state;
const asleep=(s,h,quality=1)=>advanceSleep(s,h,{phase:'sleep',quality}).state;
test('experimental 16/8 cycle does not grow debt over successive days',()=>{
  let s=createSleepState();
  for(let i=0;i<10;i++)s=asleep(awake(s,16),8);
  close(s.sleepDebt,0);
});
test('several short nights accumulate more debt than a single short night',()=>{
  let s=createSleepState();
  const one=asleep(awake(s,20),4);
  for(let i=0;i<5;i++)s=asleep(awake(s,20),4);
  close(one.sleepDebt,12);close(s.sleepDebt,60);
  assert.ok(s.sleepDebt>one.sleepDebt);
});
test('recovery after several bad nights is progressive, not reset by one night',()=>{
  const s=createSleepState({sleepDebt:60});
  const recovered=asleep(awake(s,14),10);
  close(recovered.sleepDebt,54);
  assert.ok(recovered.sleepDebt>0&&recovered.sleepDebt<s.sleepDebt);
});
test('rest reduces exertion but remains time awake',()=>{
  const s=createSleepState({sleepDebt:10,effortFatigue:10});
  const r=advanceSleep(s,2,{phase:'rest'});
  close(r.state.sleepDebt,12);close(r.repaidDebt,0);
  close(r.state.effortFatigue,6);close(r.recoveredEffort,4);
});
test('actual sleep can recover both independent ledgers',()=>{
  const s=createSleepState({sleepDebt:10,effortFatigue:10});
  const r=advanceSleep(s,2,{phase:'sleep'});
  close(r.state.sleepDebt,6);close(r.state.effortFatigue,4);
});
test('an aborted attempt or journey to bed is awake and gets no credit',()=>{
  const s=createSleepState({sleepDebt:10,effortFatigue:10});
  const r=advanceSleep(s,0.5,{phase:'awake',effort:0});
  close(r.state.sleepDebt,10.5);close(r.repaidDebt,0);close(r.recoveredEffort,0);
});
test('fragmented night pays only actual time asleep, not the full bed interval',()=>{
  const s=createSleepState({sleepDebt:20});
  let fragmented=s;
  for(let i=0;i<4;i++){fragmented=asleep(fragmented,1.5);fragmented=awake(fragmented,0.5);}
  close(fragmented.sleepDebt,10);
  close(asleep(s,8).sleepDebt,4);
});
test('poor normalized sleep quality pays less debt and effort in the pilot',()=>{
  const s=createSleepState({sleepDebt:20,effortFatigue:12});
  const good=asleep(s,3),poor=asleep(s,3,0.5);
  close(good.sleepDebt,14);close(poor.sleepDebt,17);
  assert.ok(poor.effortFatigue>good.effortFatigue);
});
test('high effort and low effort during equal waking time have equal sleep debt',()=>{
  const s=createSleepState();
  const light=awake(s,5,0.2),heavy=awake(s,5,2);
  close(light.sleepDebt,heavy.sleepDebt);close(light.effortFatigue,1);close(heavy.effortFatigue,10);
});
test('the existing circadian function changes perception but not physical debt',()=>{
  const s=createSleepState({sleepDebt:12,effortFatigue:5});
  const midnight=sleepSignals(s,0),noon=sleepSignals(s,0.5);
  assert.ok(midnight.sleepiness>noon.sleepiness);
  assert.equal(midnight.sleepDebt,noon.sleepDebt);
  assert.equal(midnight.effortFatigue,noon.effortFatigue);
  close(sleepSignals(s,0,{...POLICY,circadianAmplitude:0}).sleepiness,50);
});
test('saturated UI signals do not discard debt beyond the displayed maximum',()=>{
  const short=createSleepState({sleepDebt:25}),long=createSleepState({sleepDebt:60});
  close(sleepSignals(short,0).sleepiness,100);close(sleepSignals(long,0).sleepiness,100);
  close(asleep(short,8).sleepDebt,9);close(asleep(long,8).sleepDebt,44);
});
test('zero duration changes nothing, recovery never creates a negative balance',()=>{
  const s=createSleepState({sleepDebt:1,effortFatigue:1});
  assert.deepEqual(advanceSleep(s,0,{phase:'sleep'}).state,s);
  assert.deepEqual(asleep(s,8),createSleepState());
});
test('time subdivision preserves both ledgers for a constant phase',()=>{
  const s=createSleepState({sleepDebt:8,effortFatigue:6});
  for(const phase of ['awake','rest','sleep']){
    let v=s;
    for(let i=0;i<120;i++)v=advanceSleep(v,1/60,{phase,effort:1.5,quality:0.75}).state;
    const once=advanceSleep(s,2,{phase,effort:1.5,quality:0.75}).state;
    close(v.sleepDebt,once.sleepDebt);close(v.effortFatigue,once.effortFatigue);
  }
  assert.deepEqual(s,{sleepDebt:8,effortFatigue:6});
});
test('invalid elapsed time, phase, quality and state cannot create recovery',()=>{
  const s=createSleepState();
  for(const x of [-1,NaN,Infinity])assert.throws(()=>advanceSleep(s,x),RangeError);
  assert.throws(()=>advanceSleep(s,1,{phase:'sleep_selected'}),RangeError);
  assert.throws(()=>advanceSleep(s,1,{phase:'sleep',quality:2}),RangeError);
  assert.throws(()=>advanceSleep(s,1,{effort:-1}),RangeError);
  assert.throws(()=>createSleepState({sleepDebt:-1}),RangeError);
  assert.throws(()=>sleepSignals(s,NaN),RangeError);
});
