import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const [dir]=process.argv.slice(2);
const c=JSON.parse(readFileSync(dir+'/clean.json','utf8')),v=JSON.parse(readFileSync(dir+'/observed.json','utf8'));
assert.equal(c.pin,'36514af2');assert.equal(c.pin,v.pin);assert.equal(c.initial,v.initial);assert.equal(c.final,v.final);
assert.deepEqual(c.samples,v.samples);assert.deepEqual(c.report,v.report);assert.deepEqual(c.max,v.max);
const first=v.witness.find(x=>x.tick===702);
assert(first&&first.actor===1&&first.action==='wander');
console.log(JSON.stringify({parity:true,pin:v.pin,first}));
