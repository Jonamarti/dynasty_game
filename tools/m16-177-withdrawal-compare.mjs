import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [name, dir] = process.argv.slice(2);
const known = {
  craft: {tick:9968,id:21,steps:16000,counts:[7,5],hashes:['9dc1ef56d53f618bd43513015e7a79237a28166c2b6c04eb51a32ed888a2d4b0','8c44459cd7d09a706368de4545403d244b24f8ebc6f76e95136d820e6e16e055']},
  farmers: {tick:8959,id:13,steps:24000,counts:[2,3],hashes:['39b3dee8717698443c53552217f051c6e41ac16ea01e460d315578dadeb7ae85','20f9f129d8acca9b21072d9ae55c4536c3063e66d05d4df5a31aac1fb8624a05']},
  century: {tick:10704,id:17,steps:40000,counts:[2,2],hashes:['152dd734a4adc28b14a0b2394f0ea4567293cca8f42d54b20a8071e870e79af4','35022c7626c1e2d0dfb04f918079519f73811bfb2898657bb84541182d8e3718']},
};
if (!name || !dir || !Object.hasOwn(known,name)) throw Error('Unknown scenario/output');
const expected=known[name], arms=['control','candidate'];
const data=arms.map(arm=>JSON.parse(readFileSync(dir+'/'+arm+'-observed.json','utf8')));
for (let i=0;i<data.length;i++) {
  const x=data[i];
  assert.equal(x.scenario,name);
  assert.equal(x.runtime,'v22.23.3');
  assert.equal(x.steps,expected.steps);
  assert.equal(x.checkpoint,expected.hashes[i],'Observer did not reproduce previously validated clean checkpoint');
  assert.equal(x.opportunityCount,expected.counts[i]);
  assert.equal(x.trackedId,expected.id);
  assert.equal(x.firstTick,expected.tick);
  assert.equal(x.followupWindow,960);
  assert.equal(x.followupTicks.length,961);
  x.followupTicks.forEach((s,j)=>assert.equal(s.tick,expected.tick+j));
  for (const row of x.decisions) assert.equal(row.before.id,expected.id);
}
assert.deepEqual(data[0].opportunities[0].before,data[1].opportunities[0].before);
const describe = x => {
  const firstDecision=x.decisions[0]??null;
  const firstMeal=x.executions.find(e=>e.portions.length>0)??null;
  const actorRows=x.followupTicks.filter(s=>s.actor?.alive);
  const actionTicks={};
  for (const {actor} of actorRows) actionTicks[actor.action]=(actionTicks[actor.action]??0)+1;
  const portions={};
  for (const row of x.executions) for (const [id,n] of row.portions) portions[id]=(portions[id]??0)+n;
  const firstRelief=x.followupTicks.find((s,i)=>i>0 && s.actor &&
    x.followupTicks[i-1].actor && s.actor.needs.hunger < x.followupTicks[i-1].actor.needs.hunger)??null;
  return {checkpoint:x.checkpoint, firstDecision, firstMeal, firstRelief,
    decisionSequence:x.decisions.slice(0,20).map(d=>({tick:d.tick,chosen:d.chosen,
      hunger:d.before.needs.hunger,thirst:d.before.needs.thirst,cold:d.before.needs.cold,
      targetBuildingId:d.after.targetBuildingId,targetItemId:d.after.targetItemId,
      scores:d.scores})),
    decisions:x.decisions.length, actionTicks, observedPortions:portions,
    meanHunger:actorRows.length?actorRows.reduce((n,s)=>n+s.actor.needs.hunger,0)/actorRows.length:null,
    end:x.followupTicks.at(-1), aliveSamples:actorRows.length,
    hungerAtOffsets:[0,24,120,240,480,960].map(i=>({offset:i,hunger:x.followupTicks[i].actor?.needs.hunger??null})),
  };
};
const result={scenario:name, actor:expected.id, tick:expected.tick, window:960,
  priorCleanCheckpointParity:true, firstArrival:data[0].opportunities[0].before,
  control:describe(data[0]),candidate:describe(data[1])};
writeFileSync(dir+'/comparison.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
