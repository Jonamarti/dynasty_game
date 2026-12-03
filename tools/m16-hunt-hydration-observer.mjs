/** Exact #87 hydration hunks, plus read-only trace, only in disposable original #90 checkout. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const path='src/sim/ai/Brain.ts';
let source=readFileSync(path,'utf8');
function replace(a,b){
 assert.equal(source.split(a).length,2,'missing/ambiguous trace anchor: '+a.slice(0,100));
 source=source.replace(a,b);
}
if(process.env.TRACE_ARM==='hydration-overlay'){
 replace("import { appealOf, bestFoodFor, cravings, hydrationOf, VARIETY_WEIGHT } from '../core/Macros.ts';",
 "import { appealOf, bestFoodFor, cravings, hydrationOf, knowsPoisonous, VARIETY_WEIGHT } from '../core/Macros.ts';");
 replace("      const candidate = count > 0 ? hydrationOf(itemId, ctx.world.waterKind !== undefined) : 0;",
 "      // Thirst may change food preference, but not the actor's plant knowledge.\n      const candidate = count > 0 && !knowsPoisonous(person, itemId)\n        ? hydrationOf(itemId, ctx.world.waterKind !== undefined) : 0;");
}else assert.equal(process.env.TRACE_ARM,'original');
const score="      ? hydratingFood : winterReserveFood ?? carriedFood;";
replace(score,score+`
    if (person.id === 10 && person.inventory.has('toxic_berries')) {
      console.log('ACTOR10_FOOD_SCORE '+JSON.stringify({
        tick:ctx.time.tick, actorId:person.id, action:person.action,
        ordered:person.order!==null, knowsPoison:person.knownTech.has('plant_lore'),
        hunger:person.needs.hunger, thirst:person.needs.thirst,
        hungerDrive:hunger, thirstDrive:thirst,
        carriedFood, hydratingFood, winterReserveFood, foodToEat,
        priorTarget:person.targetItemId,
      }));
    }`);
const commit="      case 'eat':\n        person.targetItemId = found.foodToEat;";
replace(commit,commit+`
        if (person.id===10 && (person.inventory.has('toxic_berries') || found.foodToEat==='toxic_berries')) {
          console.log('ACTOR10_EAT_COMMIT '+JSON.stringify({
            tick:ctx.time.tick, actorId:person.id,
            knowsPoison:person.knownTech.has('plant_lore'), ordered:person.order!==null,
            target:found.foodToEat,
          }));
        }`);
writeFileSync(path,source);
