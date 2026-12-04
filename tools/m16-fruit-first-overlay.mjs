import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const path='arm/src/sim/systems/ActionSystem.ts';
let source=readFileSync(path,'utf8');
function once(old,next){assert.equal(source.split(old).length,2,'unexpected anchor '+old);source=source.replace(old,next);}
once("    if (person.yieldKey === null) person.yieldKey = 'yield:pick';",
`    if (person.yieldKey === null) {
      person.yieldKey = 'yield:pick';
      console.log('FRUIT_START '+JSON.stringify({actor:person.id,tick:ctx.tick,tree:tree.id,actionTicks:person.actionTicks}));
    }`);
once("    const picked = tree.pick(Math.min(Math.max(0, yieldUnits - eatenAtSource), room));",
`    const picked = tree.pick(Math.min(Math.max(0, yieldUnits - eatenAtSource), room));
    console.log('FRUIT_PULL '+JSON.stringify({actor:person.id,tick:ctx.tick,tree:tree.id,
      item:fruitId,offered:yieldUnits,carried:picked,eatenAtSource,room,remaining:tree.fruit,
      nutritionPerUnit:fruitId ? ITEMS[fruitId]?.nutrition ?? 0 : 0,
      actionTicks:person.actionTicks,workTicks:person.workedTicks}));`);
once("      const observed = person.yieldNutrition / person.actionTicks * 100;",
`      const observed = person.yieldNutrition / person.actionTicks * 100;
      if (person.yieldKey === 'yield:pick') console.log('FRUIT_FINISH '+JSON.stringify({
        actor:person.id,tick:person.lastActionTick,action:person.action,
        tree:person.targetTreeId,actionTicks:person.actionTicks,workTicks:person.workedTicks,
        carriedNutrition:person.yieldNutrition,observed,outcome}));`);
once("    this.finish(person, 'failed', reason !== 'module_disabled');",
`    if (person.yieldKey === 'yield:pick') console.log('FRUIT_END '+JSON.stringify({
      actor:person.id,tick:ctx.tick,action:person.action,reason,outcome:'failed'}));
    this.finish(person, 'failed', reason !== 'module_disabled');`);
once("    this.finish(person, 'interrupted');",
`    if (person.yieldKey === 'yield:pick') console.log('FRUIT_END '+JSON.stringify({
      actor:person.id,tick:ctx.tick,action:person.action,reason,outcome:'interrupted'}));
    this.finish(person, 'interrupted');`);
writeFileSync(path,source);
