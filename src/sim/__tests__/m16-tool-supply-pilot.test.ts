import {describe,expect,it} from 'vitest';
import {SEEDS,VARIANTS,runToolSupply} from '../../../tools/m16-182-tool-supply.ts';

describe('#182 autonomous acquisition of raw materials and manufacture',()=>{
 for(const seed of SEEDS)for(const variant of VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runToolSupply(seed,variant,'clean'),b=runToolSupply(seed,variant,'observed');
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   expect(b.after.tick-b.before.tick).toBe(b.limit);
   const free=(d:typeof b.decisions[number])=>d.order===null&&d.allowed===null;
   const craftChoices=b.decisions.filter(d=>free(d)&&d.chosen==='craft'&&d.recipe==='handaxe');
   const blocked=b.decisions.filter(d=>d.chosen==='gather'&&
    Object.entries(b.sourceIds).some(([kind,id])=>id===d.node&&!d.before.room[kind]));
   const actual=b.crafts.filter(c=>c.order===null&&craftChoices.some(d=>d.actor===c.actor&&d.tick<=c.tick)&&
    (variant==='fetch-flint'?b.harvests.some(h=>h.kind==='flint'&&h.actor===c.actor&&h.tick<c.tick&&h.order===null):
    variant==='fetch-sticks'?b.harvests.some(h=>h.kind==='sticks'&&h.actor===c.actor&&h.tick<c.tick&&h.order===null):
    ['flint','sticks'].every(kind=>b.harvests.some(h=>h.kind===kind&&h.actor===c.actor&&h.tick<c.tick&&h.order===null))));
   console.log('TOOL_SUPPLY_EVIDENCE '+JSON.stringify({seed,variant,crafts:b.crafts,qualifiedCrafts:actual.length,
    harvested:b.harvests,blockedGatherChoices:blocked.length,blockedSpecificWithTotalRoom:blocked.filter(d=>d.before.carrying<d.before.capacity).length,
    blockedTotalLoad:blocked.filter(d=>d.before.carrying>=d.before.capacity).length,firstBlocked:blocked[0]??null,
    firstDecisions:b.decisions.slice(0,10),lastDecisions:b.decisions.slice(-4),
    before:b.before,after:b.after,parity:true}));
   expect(b.unexplained).toHaveLength(0);
   for(const h of b.harvests)expect(h.credit,'actual resource debit/pack credit').toBe(h.debit);
   for(const id of ['flint','sticks'] as const)
    expect(b.before.stocks[id]!-b.after.stocks[id]!).toBe(b.harvests.filter(h=>h.kind===id).reduce((n,h)=>n+h.debit,0));
   for(const c of b.crafts){
    expect(c.order).toBeNull();expect(c.before.flint-c.after.flint).toBe(1);
    expect(c.before.sticks-c.after.sticks).toBe(1);expect(c.after.axe-c.before.axe).toBe(1);
   }
   if(variant==='no-flint'||variant==='no-knowledge'){
    expect(b.crafts).toHaveLength(0);expect(craftChoices).toHaveLength(0);
   }else{
    expect(actual.length,'same autonomous actor actually acquires missing ingredients and crafts').toBeGreaterThan(0);
   }
  },20000);
 }
});
