import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const path='src/sim/ai/Brain.ts',source=readFileSync(path,'utf8');
const anchor='    const observeDecision = (action: string | null) => {\n';
assert.equal(source.split(anchor).length,2);
const witness='      if (telemetry.isEnabled() && person.id === 1 && ctx.time.tick >= 690 && ctx.time.tick <= 730) telemetry.count("lab227:" + JSON.stringify({tick:ctx.time.tick,actor:person.id,action,prior:person.action,order:person.order,needs:person.needs,pressures,preferredDrive,intakeWake,hasIntakeAnswer,entryPressure,tieMargin,raw:scores,allowed:allowedPool,viable:pool,decisionPool,waterFound:found.water!==null,urgentDrink,urgentFoodAction,urgentFoodExplore,continuingRoute}));\n';
writeFileSync(path,source.replace(anchor,anchor+witness));
