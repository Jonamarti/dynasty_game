import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const path='arm/src/sim/systems/ActionSystem.ts';
const arm=process.env.TRACE_ARM;
assert(['carried','fruit-gross','node-gross','all-gross'].includes(arm));
let code=readFileSync(path,'utf8');
function once(a,b){assert.equal(code.split(a).length,2,'unexpected anchor '+a);code=code.replace(a,b);}
if(arm==='fruit-gross'||arm==='all-gross') once(
  'person.yieldNutrition += (ITEMS[tree.def.fruitItem]?.nutrition ?? 0) * picked;',
  'person.yieldNutrition += (ITEMS[tree.def.fruitItem]?.nutrition ?? 0) * (picked + eatenAtSource);');
if(arm==='node-gross'||arm==='all-gross') once(
  'person.yieldNutrition += (ITEMS[node.itemId]?.nutrition ?? 0) * taken;',
  'person.yieldNutrition += (ITEMS[node.itemId]?.nutrition ?? 0) * (taken + eatenAtSource);');
writeFileSync(path,code);
