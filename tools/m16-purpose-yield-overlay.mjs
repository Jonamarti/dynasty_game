import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const arm=process.env.TRACE_ARM;
assert(['carried','confidence-only','purpose-split','split-confidence'].includes(arm));
const split=arm==='purpose-split'||arm==='split-confidence';
const confidence=arm==='confidence-only'||arm==='split-confidence';
const module=readFileSync('tools/m16-purpose-yield-model.ts','utf8')
  .replace('__SPLIT__',String(split)).replace('__CONFIDENCE__',String(confidence));
writeFileSync('arm/src/sim/ai/ExperimentalFoodReturn.ts',module);
function edit(path,changes){
  const file='arm/'+path;let source=readFileSync(file,'utf8');
  for(const [old,next] of changes){assert.equal(source.split(old).length,2,'unexpected anchor '+old);source=source.replace(old,next);}
  writeFileSync(file,source);
}
if(arm!=='carried'){
 edit('src/sim/ai/Brain.ts',[
  ["import { expectationRatio, garmentWarmthGain, techAppeal } from './Beliefs.ts';",
   "import { expectationRatio, garmentWarmthGain, techAppeal } from './Beliefs.ts';\nimport { experimentalFoodRatio } from './ExperimentalFoodReturn.ts';"],
  ["expectationRatio(person, foodNode.kind === 'fish' ? 'yield:fish' : 'yield:forage')",
   "experimentalFoodRatio(person, foodNode.kind === 'fish' ? 'yield:fish' : 'yield:forage',\n              hunger * 1.6 * shortfall, familyFoodDrive * 1.6, stockpileWish)"],
  ["expectationRatio(person, 'yield:pick')",
   "experimentalFoodRatio(person, 'yield:pick', hunger * 2.3 * shortfall, familyFoodDrive * 2.3, possession * 0.35)"]
 ]);
}
if(split){
 edit('src/sim/systems/ActionSystem.ts',[
  ["import { noteWorkOutcome } from '../core/Mood.ts';",
   "import { noteWorkOutcome } from '../core/Mood.ts';\nimport { finishPersonalEvidence, recordSourceMeal } from '../ai/ExperimentalFoodReturn.ts';"],
  ["    if (person.yieldKey !== null && person.actionTicks >= 20) {",
   "    finishPersonalEvidence(person);\n    if (person.yieldKey !== null && person.actionTicks >= 20) {"],
  ["        consumeFoodAtSource(person, node.itemId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,\n          ctx.world.waterKind !== undefined, portion);",
   "        const beforeMealHunger = person.needs.hunger;\n        consumeFoodAtSource(person, node.itemId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,\n          ctx.world.waterKind !== undefined, portion);\n        recordSourceMeal(person, beforeMealHunger, person.needs.hunger);"],
  ["        consumeFoodAtSource(person, fruitId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,\n          ctx.world.waterKind !== undefined, portion);",
   "        const beforeMealHunger = person.needs.hunger;\n        consumeFoodAtSource(person, fruitId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,\n          ctx.world.waterKind !== undefined, portion);\n        recordSourceMeal(person, beforeMealHunger, person.needs.hunger);"]
 ]);
}
