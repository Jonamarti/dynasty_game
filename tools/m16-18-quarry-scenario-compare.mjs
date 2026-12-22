import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [name,dir]=process.argv.slice(2);
const before=JSON.parse(readFileSync(join(dir,'before.json'),'utf8'));
const after=JSON.parse(readFileSync(join(dir,'after.json'),'utf8'));
assert.equal(before.name,name);assert.equal(after.name,name);assert.equal(before.steps,after.steps);
assert.equal(before.unknown.length, name==='smiths'?6:1, 'reproduce exact #250 unknown-hunt count');
assert.equal(before.checks.find(c=>c.id==='people-act-on-what-they-know')?.ok,false);
const attribution=before.unknown.map(w=>({tick:w.tick,actor:w.actor,expected:w.kinds,remembered:w.memory,
  mismatch: w.memory?.some(m=>!w.kinds.includes(m.kind)&&Math.hypot(m.x-w.x,m.y-w.y)<=1)??false}));
const checked=after.checks.find(c=>c.id==='people-act-on-what-they-know');
const changes=after.checks.flatMap(c=>{const prev=before.checks.find(b=>b.id===c.id);
  return prev&&prev.ok===c.ok&&prev.skipped===c.skipped?[]:[{id:c.id,before:prev,after:c}];});
const result={name,beforeUnknown:before.unknown.length,afterUnknown:after.unknown.length,attribution,
  knowledgePassAfter:checked?.ok===true&&!checked.skipped,changes};
writeFileSync(join(dir,'comparison.json'),JSON.stringify(result,null,2)+'\n');
console.log('QUARRY_COMPARISON '+JSON.stringify(result));
assert.equal(after.unknown.length,0,'remaining unknown hunt choices');
assert.equal(result.knowledgePassAfter,true,'knowledge check must pass, not skip');
// Other transitions remain visible; this is a targeted lab, not a full acceptance gate.
