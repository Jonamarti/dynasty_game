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
