/** Temporary, exact-source diagnostic overlay. Never committed to src/sim. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const patches=[
 ['src/sim/core/Macros.ts',
  '  if (evidence) recordMealOutcome(evidence, outcome, person);',
  '  if (evidence) recordMealOutcome(evidence, outcome, person);\n  if (telemetry.isEnabled()) telemetry.count("lab229:" + JSON.stringify({kind:"meal",tick,actor:person.id,itemId,amount,fromPack,nutrition:eaten,water:hydration,outcome}));'],
 ['src/sim/systems/NeedsSystem.ts',
  '      const thirstRate = thirstDriftPerTick(cfg, person.action, time.temperature);',
  '      const thirstRate = thirstDriftPerTick(cfg, person.action, time.temperature);\n      if (telemetry.isEnabled()) telemetry.count("lab229:" + JSON.stringify({kind:"needs",tick:time.tick,actor:person.id,hungerDemand:cfg.hungerRate*hungerFactor,hungerFactor,waterDemand:thirstRate,exertion,swimming,action:person.action}));'],
 ['src/sim/systems/NeedsSystem.ts',
  '        person.needs.thirst = Math.min(100, person.needs.thirst + poisonThirst(person.conditions));',
  '        if (telemetry.isEnabled()) telemetry.count("lab229:" + JSON.stringify({kind:"poisonLoss",tick:time.tick,actor:person.id,waterDemand:poisonThirst(person.conditions),hungerPressure:poisonHunger(person.conditions)}));\n        person.needs.thirst = Math.min(100, person.needs.thirst + poisonThirst(person.conditions));'],
];
const changed=new Map();
for(const [path,needle,replacement] of patches){
 const s=changed.get(path)??readFileSync(path,'utf8');
 assert.equal(s.split(needle).length,2,'source anchor '+path);
 changed.set(path,s.replace(needle,replacement));
}
for(const [path,s] of changed)writeFileSync(path,s);
