import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [seed,dir]=process.argv.slice(2);
const results=[];
for(const variant of ['strong-defender','weak-defender','neutral-no-attack','hostile-no-order']){
 const read=mode=>JSON.parse(readFileSync(dir+'/'+variant+'-'+mode+'.json','utf8'));
 const a=read('clean'),b=read('observed');
 assert.equal(a.seed,seed);assert.equal(b.seed,seed);
 assert.equal(a.variant,variant);assert.equal(b.variant,variant);
 assert.equal(a.initial,b.initial);assert.equal(a.final,b.final,'Observer changes actual replay');
 assert.deepEqual(a.after,b.after);assert.deepEqual(a.telemetry,b.telemetry);
 assert.equal(b.after.tick-b.before.tick,b.limit);
 const firstBlow=b.blows.find(h=>h.actor===b.raiderId&&h.target===b.defenderId);
 const responseChoices=b.decisions.filter(d=>d.attacker===b.raiderId&&d.capable&&
   d.order===null&&d.allowed===null&&firstBlow&&d.tick>=firstBlow.tick);
 const first=responseChoices[0]??null;
 const valid=d=>d.chosen==='attack'&&d.target===b.raiderId||d.chosen==='flee'&&d.fleeFrom===b.raiderId;
 const counterblow=firstBlow&&b.blows.some(h=>h.actor===b.defenderId&&h.target===b.raiderId&&
   h.order===null&&h.tick>=firstBlow.tick&&h.healthAfter<h.healthBefore);
 const retreat=b.retreat.filter(h=>h.order===null&&h.walkable&&h.moved>0);
 const actualRetreat=retreat.some(h=>h.to>h.from);
 const physicalResponse=!!counterblow||actualRetreat;
 let status;
 if(variant==='strong-defender'||variant==='weak-defender'){
  status=!firstBlow?'stimulus-not-delivered':!first?'no-capable-decision-observed':
   !valid(first)?'first-response-not-demonstrated':
   physicalResponse?'defensive-capability-observed':'choice-only-physical-response-not-demonstrated';
 }else if(variant==='neutral-no-attack'){
  status=!firstBlow&&!b.blows.some(h=>h.actor===b.defenderId&&h.target===b.raiderId)&&
   !b.decisions.some(d=>d.chosen==='attack'&&d.target===b.raiderId||d.chosen==='flee'&&d.fleeFrom===b.raiderId)
   ?'negative-control-held':'neutral-violence-or-flight-observed';
 }else status=firstBlow?'spontaneous-aggression-observed':'no-raider-blow-observed';
 results.push({variant,status,sameBuildParity:true,firstBlow:firstBlow??null,
   firstResponse:first,defensiveChoices:responseChoices.filter(valid).length,
   otherChoices:responseChoices.filter(d=>!valid(d)).length,
   counterblow:!!counterblow,actualRetreat,retreatTicks:retreat.length,
   blows:b.blows,after:b.after});
}
writeFileSync(dir+'/comparison.json',JSON.stringify({seed,results},null,2)+'\n');
console.log(JSON.stringify({seed,results},null,2));
if(results.slice(0,3).some(r=>!['defensive-capability-observed','negative-control-held'].includes(r.status)))
 console.log('::warning::One or more controlled outcomes not demonstrated; inspect before defining regression contract.');
