import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const arm=process.env.TRACE_ARM;
assert(['control','pick-only','chop-only','both'].includes(arm));
const path='src/sim/systems/ActionSystem.ts';
const original=readFileSync('arm/'+path,'utf8');
const candidate=readFileSync('repair/'+path,'utf8');
function once(text,old,next){assert.equal(text.split(old).length,2,'unexpected anchor');return text.replace(old,next);}
const label="    if (person.yieldKey === null) person.yieldKey = 'yield:pick';\n";
const before="    person.targetX = tree.x;\n    person.targetY = tree.y;\n    if (!this.travel(person, ctx, 'hunger')) return;";
const after="    // Attribute fruit-gathering experience to the activity producing it.\n"+label+before;
const remove=text=>once(text,label,'');
const add=text=>once(text,before,after);
assert.equal(add(remove(original)),candidate,'candidate has other changes');
let text=original;
if(arm==='chop-only'||arm==='both')text=remove(text);
if(arm==='pick-only'||arm==='both')text=add(text);
writeFileSync('arm/'+path,text);
