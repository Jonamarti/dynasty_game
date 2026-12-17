import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,localProjection,makeAudit} from './m16-230-decision-audit.mjs';
import {createShadow} from './m16-229-shadow-ledger.mjs';
const exec=(o={})=>({actor:1,tick:10,action:'sleep',afterAction:'idle',targetBuildingId:2,targetX:1,targetY:2,x:1,y:2,moved:false,coreDebt:40,discomfort:5,coverage:0,projection:null,stops:[{kind:'stop',reason:'hungry'}],events:{sleeping:0,sleeping_open:0,sleeping_furniture:0,rest:0,sheltering:0},...o});
const choice=(o={})=>({actor:1,tick:10,action:'sleep',...o});
const recovered=(o={})=>exec({action:'shelter',afterAction:'shelter',stops:[],events:{sleeping:0,sleeping_open:0,sleeping_furniture:0,rest:0,sheltering:1},...o});
const sample=(o={})=>({tick:10,x:1,y:2,coldRate:.06,temperature:-1,carried:0,torch:0,hearth:0,buildingShelter:0,wet:false,swimming:false,hungerFactor:1,...o});
const shadow=()=>{const s=createShadow({hunger:60,thirst:40,ticksPerDay:240,hungerRate:.055});s.thermal={coreDebt:45,discomfort:10};return s;};
test('explicit stop is not recovery even if the action label said sleep',()=>{
 assert.deepEqual(classify(exec()),{actual:0,kind:'stop:hungry'});
 assert.equal(classify(exec({stops:[],moved:true})).kind,'moved-without-recovery');
});
test('shelter completion without stop is not assigned an invented reason',()=>{
 assert.deepEqual(classify(recovered({afterAction:'idle'})),{actual:1,kind:'recovery-then-idle'});
});
test('same goal next tick after stationary exit is counted with actual choice',()=>{
 const a=makeAudit();a.choice(choice());a.execute(exec());a.endTick();
 a.choice(choice({tick:11}));a.execute(exec({tick:11}));a.endTick();
 const r=a.result();assert.equal(r.totals.matchedChoices,2);
 assert.equal(r.totals.sameGoalReselectedAfterStationaryExit,1);
 assert.equal(r.byAction.sleep['stop:hungry'],2);
});
test('changed goal, movement, or no actual choice never counts as reselection',()=>{
 for(const [prior,next,hasChoice] of [[exec(),exec({tick:11,targetBuildingId:3}),true],[exec({moved:true}),exec({tick:11}),true],[exec(),exec({tick:11}),false],[exec(),exec({tick:12}),true]]){
  const a=makeAudit();a.execute(prior);a.endTick();if(hasChoice)a.choice(choice({tick:next.tick}));a.execute(next);a.endTick();
  assert.equal(a.result().totals.sameGoalReselectedAfterStationaryExit,undefined);
 }
});
test('unmatched choices remain explicit rather than disappearing',()=>{
 const a=makeAudit();a.choice(choice());a.endTick();
 a.choice(choice({tick:11}));a.execute(exec({tick:11,action:'drink'}));a.endTick();
 const r=a.result();assert.equal(r.totals.choices,2);assert.equal(r.totals.unmatchedChoices,2);
});
test('actual next action after an exit is counted even when not recovery',()=>{
 const a=makeAudit();a.execute(exec());a.endTick();a.execute(exec({tick:11,action:'drink'}));
 assert.equal(a.result().byAction.sleep['next:drink'],1);
});
test('local projection requires actual stationary recovery and exact matching exposure',()=>{
 const r=recovered(),s=shadow();
 for(const e of [null,sample({tick:9}),sample({x:2}),sample({coldRate:0})])assert.equal(localProjection(r,e,s),null);
 assert.equal(localProjection({...r,moved:true},sample(),s),null);
 assert.equal(localProjection(exec(),sample(),s),null);
 const before=JSON.stringify(s),p=localProjection(r,sample(),s);
 assert.equal(p.verdict,'avoid');assert.equal(p.reason,'no-projected-destination-recovery');assert.equal(JSON.stringify(s),before);
});
test('actual local cover can change thermal projection without crediting a meal or sleep',()=>{
 const s=shadow(),r=recovered(),p=localProjection(r,sample({buildingShelter:1,hearth:.35}),s);
 assert(p.projectedThermal.coreDebt<s.thermal.coreDebt);
 assert(p.projectedBody.reserve<s.energy.reserve);
 assert.equal(p.elapsed,1);
});
test('coverage and surface/deep risk counted independently of recovery',()=>{
 const a=makeAudit();a.execute(recovered());const r=a.result().byAction.shelter;
 assert.equal(r.recoveryWithoutPreNeedsCoverage,1);assert.equal(r.urgentCoreLowSurface,1);
});
