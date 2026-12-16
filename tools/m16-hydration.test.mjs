import test from 'node:test';
import assert from 'node:assert/strict';
import {createHydration,elapseHydration,receiveWater,hydrationSignals,POLICY} from './m16-hydration.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const lose=(s,h,lossPerHour=2,thirstRisePerHour=3)=>elapseHydration(s,h,{lossPerHour,thirstRisePerHour});
test('equal thirst may conceal very different physical water deficits',()=>{
 const a=hydrationSignals(createHydration({water:90,thirst:60})),b=hydrationSignals(createHydration({water:30,thirst:60}));
 close(a.thirst,b.thirst);close(a.deficit,10);close(b.deficit,70);
});
test('ordinary hydration cannot bank a seasonal surplus',()=>{
 let s=createHydration();let overflow=0;
 for(let i=0;i<80;i++){s=lose(s,4).state;const r=receiveWater(s,20);s=r.state;overflow+=r.overflow;}
 close(s.water,100);close(overflow,80*12);
});
test('loss and actual retained water reconcile independently of the sensation',()=>{
 const s=createHydration({water:80,thirst:10}),r=lose(s,5,4,0.5),q=receiveWater(r.state,12);
 close(r.demand,r.lost+r.uncovered);close(12,q.deposited+q.overflow);
 close(q.state.water,s.water-r.lost+q.deposited);close(q.state.thirst,0.5);close(hydrationSignals(q.state).deficit,28);
});
test('partial real intake credits only the actual amount',()=>{
 const s=createHydration({water:40,thirst:80});
 const r=receiveWater(s,6*0.25);
 close(r.state.water,41.5);close(r.state.thirst,78.5);
});
test('zero retained fluid or an uncompleted trip cannot hydrate',()=>{
 const s=createHydration({water:50,thirst:65});
 assert.deepEqual(receiveWater(s,0).state,s);
 const r=lose(s,1);close(r.state.water,48);assert.ok(r.state.thirst>s.thirst);
});
test('thirst can saturate without hiding subsequent physical loss',()=>{
 const s=createHydration({water:90,thirst:98}),a=lose(s,1),b=lose(a.state,10);
 close(a.state.thirst,100);close(b.state.thirst,100);
 close(a.state.water,88);close(b.state.water,68);
});
test('an accepted drink may relieve the sensation before fully restoring water',()=>{
 const s=createHydration({water:40,thirst:12}),r=receiveWater(s,12);
 close(r.state.thirst,0);close(hydrationSignals(r.state).deficit,48);
});
test('hot/exerting loss is higher than cool/resting loss at equal signal rates',()=>{
 const s=createHydration(),a=lose(s,4,1,2),b=lose(s,4,3,2);
 close(a.state.thirst,b.state.thirst);close(a.state.water,96);close(b.state.water,88);
});
test('illness loss input consumes water once and can exhaust the ledger',()=>{
 const s=createHydration({water:9,thirst:20}),r=lose(s,3,5,2);
 close(r.state.water,0);close(r.lost,9);close(r.uncovered,6);
 close(r.demand,r.lost+r.uncovered);
});
test('water and signal stay bounded and overflow is explicit',()=>{
 const s=createHydration({water:98,thirst:5}),r=receiveWater(s,12);
 close(r.state.water,100);close(r.deposited,2);close(r.overflow,10);close(r.state.thirst,0);
});
test('constant loss subdivides identically including uncovered demand',()=>{
 const s=createHydration({water:3,thirst:95});
 let state=s,lost=0,uncovered=0;
 for(let i=0;i<120;i++){const r=lose(state,1/60);state=r.state;lost+=r.lost;uncovered+=r.uncovered;}
 const once=lose(s,2);
 close(state.water,once.state.water);close(state.thirst,once.state.thirst);
 close(lost,once.lost);close(uncovered,once.uncovered);assert.deepEqual(s,{water:3,thirst:95});
});
test('custom lab capacity and invalid numbers are handled explicitly',()=>{
 const p={capacity:50},s=createHydration({water:40},p);
 close(hydrationSignals(s,p).deficitFraction,0.2);
 close(createHydration({},p).water,50);
 for(const x of [-1,NaN,Infinity]){assert.throws(()=>receiveWater(s,x,{},p),RangeError);assert.throws(()=>lose(s,x),RangeError);}
 assert.throws(()=>createHydration({water:101}),RangeError);
 assert.throws(()=>createHydration({water:0},{...POLICY,capacity:0}),RangeError);
 assert.throws(()=>elapseHydration(s,1,{lossPerHour:-1,thirstRisePerHour:1},p),RangeError);
});
