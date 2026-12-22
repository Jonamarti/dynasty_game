import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];const read=arm=>JSON.parse(readFileSync(join(dir,arm+'.json'),'utf8'));
const parent=read('parent'),candidate=read('candidate'),combined=read('combined');
assert.equal(parent.steps,candidate.steps);assert.equal(parent.steps,combined.steps);
const check=r=>r.checks.find(c=>c.id==='kills-are-butchered-for-bone');
assert.equal(parent.kills.length,0);assert.equal(check(parent).skipped,true);
assert.equal(candidate.kills.length,3);assert.equal(check(candidate).ok,false);
assert.match(check(candidate).detail,/^3 kills gave 0 of bone and sinew/);
const fullDrops=candidate.kills.filter(k=>k.boneWorking>0&&k.after.carrying===k.after.carryCapacity&&
 k.after.bone===k.before.bone&&k.after.sinew===k.before.sinew&&
 JSON.stringify(k.drops.map(d=>[d.item,d.count]))===JSON.stringify([['bone',3],['sinew',2]]));
const summary={before:{kills:parent.kills.length,bone:check(parent)},
 quarry:{kills:candidate.kills.length,fullCapacityDrops:fullDrops.length,bone:check(candidate),materials:candidate.materials},
 combined:{kills:combined.kills.length,bone:check(combined),materials:combined.materials,transfers:combined.transfers},
 knowledge:combined.checks.find(c=>c.id==='people-act-on-what-they-know')};
writeFileSync(join(dir,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log('HUNTERS_BONE_COMPARISON '+JSON.stringify(summary));
// Report the physical cause and actual outcome, not a green workflow as approval.
assert.equal(fullDrops.length,3,'reproduce actual carcass evidence, not merely aggregate count');
