/** Instrument only the disposable exact-SHA working copy, not the PR. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const path='src/sim/core/Macros.ts';
const before=readFileSync(path,'utf8');
const anchor="  telemetry.count('ate_' + itemId);";
assert.equal(before.split(anchor).length,2,'consumption anchor missing or ambiguous');
const insert=[
 "  // DIAGNOSTIC ONLY: actual positive consumption, before physiological effects.",
 "  if (itemId === 'toxic_berries' && person.knownTech.has('plant_lore')) {",
 "    console.log('KNOWN_POISON_ROUTE '+JSON.stringify({",
 "      tick, actorId: person.id, bandId: person.bandId,",
 "      age: person.age, action: person.action, targetItemId: person.targetItemId,",
 "      ordered: person.order !== null, fromPack, amount,",
 "      hungerBefore: person.needs.hunger, thirstBefore: person.needs.thirst,",
 "      remainingInPack: person.inventory.count(itemId),",
 "      stack: new Error('known poison intake').stack?.split('\\n').slice(0,8),",
 "    }));",
 "  }",
].join('\n');
writeFileSync(path,before.replace(anchor,insert+'\n'+anchor));

const actionPath='src/sim/systems/ActionSystem.ts';
const actionBefore=readFileSync(actionPath,'utf8');
const actionAnchor="    if (!foodId) {\n      this.abandon(person, 'nothing_to_give', ctx);";
assert.equal(actionBefore.split(actionAnchor).length,2,'direct feeding anchor missing or ambiguous');
const actionInsert=[
 "    // DIAGNOSTIC ONLY: actual completed feeding encounters, before debit.",
 "    if (feedsDependentChild && other.knownTech.has('plant_lore') && person.inventory.count('toxic_berries') > 0) {",
 "      console.log('FEEDING_OFFER '+JSON.stringify({tick:ctx.tick, donor:person.id, receiver:other.id,",
 "        donorKnows:person.knownTech.has('plant_lore'), recipientHunger:other.needs.hunger,",
 "        recipientThirst:other.needs.thirst, chosen:foodId,",
 "        stock:person.inventory.entries().filter(([item,count])=>count>0 && (ITEMS[item]?.nutrition??0)>0)}));",
 "    }",
].join('\n');
writeFileSync(actionPath,actionBefore.replace(actionAnchor,actionInsert+'\n'+actionAnchor));

const brainPath='src/sim/ai/Brain.ts';
const brainBefore=readFileSync(brainPath,'utf8');
const decisionAnchor="      if (answeringAssailant) recordUnderAttackDecision(action);";
assert.equal(brainBefore.split(decisionAnchor).length,2,'care choice anchor missing');
const choiceInsert=[
 "      if (action === 'feed' || action === 'give' || action === 'bring_food') {",
 "        console.log('CARE_CHOICE '+JSON.stringify({tick:ctx.time.tick,donor:person.id,action,",
 "          accepts:bestFoodFor(person,undefined,ctx.motivation.cravings,ctx.motivation.beliefChoice)!==null,",
 "          donorKnows:person.knownTech.has('plant_lore')}));",
 "      }",
].join('\n');
writeFileSync(brainPath,brainBefore.replace(decisionAnchor,decisionAnchor+'\n'+choiceInsert));
const encounterBefore=readFileSync(actionPath,'utf8');
const encounterInsert=[
 "    if (person.targetItemId === null) {",
 "      console.log('CARE_ENCOUNTER '+JSON.stringify({tick:ctx.tick,donor:person.id,receiver:other.id,",
 "        direct:feedsDependentChild,chosen:foodId,",
 "        donorAccepts:bestFoodFor(person,undefined,ctx.motivation.cravings,ctx.motivation.beliefChoice)!==null,",
 "        receiverKnows:other.knownTech.has('plant_lore')}));",
 "    }",
].join('\n');
assert.equal(encounterBefore.split(actionAnchor).length,2);
writeFileSync(actionPath,encounterBefore.replace(actionAnchor,encounterInsert+'\n'+actionAnchor));
