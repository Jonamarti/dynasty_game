import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const [variant,observe]=process.argv.slice(2);
assert(['control','witness','natural'].includes(variant));
assert(['yes','no'].includes(observe));
const brainPath='src/sim/ai/Brain.ts', actionPath='src/sim/systems/ActionSystem.ts';
let brain=readFileSync(brainPath,'utf8');
let action=readFileSync(actionPath,'utf8');
function once(src,anchor,replacement) {
  assert.equal(src.split(anchor).length,2,'missing or ambiguous exact source anchor: '+anchor);
  return src.replace(anchor,replacement);
}
const beforeObserve='    const observeDecision = (action: string | null) => {\n';
const beforeRoute='    // A route has already paid its travel cost. Keep it while its action is\n';
if(observe==='yes') {
  brain=once(brain,beforeObserve,
    '    let lab227Applied = false;\n'+beforeObserve+
    '      if (telemetry.isEnabled() && (lab227Applied || (person.id === 1 && ctx.time.tick >= 690 && ctx.time.tick <= 730))) telemetry.count("lab227new:" + JSON.stringify({kind:"decision",tick:ctx.time.tick,actor:person.id,action,prior:person.action,order:person.order,needs:person.needs,pressures,preferredDrive,intakeWake,hasIntakeAnswer,raw:scores,allowed:allowedPool,viable:pool,decisionPool,water:found.water,applied:lab227Applied}));\n');
}
if(variant!=='control') {
  // Witness is a one-decision counterfactual only. Natural uses the same
  // eligibility rule without actor/time restrictions. Neither is production.
  const scope=variant==='witness'?' && person.id === 1 && ctx.time.tick === 702':'';
  const policy=
    "    // LAB #227: recover an already scored thirst answer only when the\n"+
    "    // suppressed rest/sleep leaves a home-drive pool containing wander alone.\n"+
    "    if (pool !== allowedPool && intakeWake === 'thirsty' && person.action === 'idle' &&\n"+
    "        preferredDrive === 'home' && decisionPool.length === 1 && decisionPool[0].id === 'wander' &&\n"+
    "        !pool.some(row => protectedNeedAction(row.id, found, person)) &&\n"+
    "        pool.some(row => row.id === 'drink' && actionAnswersDrive('thirst', row.id, found, ctx, person))"+scope+") {\n"+
    "      decisionPool = pool.filter(row => (row.id === 'drink' || row.id === 'eat') &&\n"+
    "        actionAnswersDrive('thirst', row.id, found, ctx, person));\n"+
    "      preferredDrive = null;\n"+
    (observe==='yes'?'      lab227Applied = true;\n':'')+
    "    }\n";
  brain=once(brain,beforeRoute,policy+beforeRoute);
}
if(observe==='yes') {
  const anchor="    person.needs.thirst = Math.max(0, person.needs.thirst - 6);\n    telemetry.count('drink_fresh');\n";
  action=once(action,anchor,
    '    const lab227Before = person.needs.thirst;\n'+anchor+
    '    if (telemetry.isEnabled()) telemetry.count("lab227new:" + JSON.stringify({kind:"fresh",tick:ctx.tick,actor:person.id,x:person.x,y:person.y,targetX:person.targetX,targetY:person.targetY,before:lab227Before,after:person.needs.thirst}));\n');
}
writeFileSync(brainPath,brain);
writeFileSync(actionPath,action);
