import {describe,expect,it} from 'vitest';
import {TOOL_SEEDS,TOOL_VARIANTS,runToolTrial} from '../../../tools/m16-182-axe-ingredient-errand.ts';

describe('#182 actual timber demand and autonomous tool material acquisition',()=>{
 for(const seed of TOOL_SEEDS)for(const variant of TOOL_VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runToolTrial(seed,variant,'clean'),b=runToolTrial(seed,variant,'observed');
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   const free=(d:typeof b.decisions[number])=>d.order===null&&d.allowed===null;
   const crafts=b.crafts.filter(c=>c.order===null&&b.decisions.some(d=>free(d)&&d.actor===c.actor&&
    d.chosen==='craft'&&d.recipe==='handaxe'&&d.tick<=c.tick));
   const qualified=crafts.filter(c=>['flint','sticks'].every(kind=>b.harvests.some(h=>h.kind===kind&&
    h.actor===c.actor&&h.tick<c.tick&&h.order===null)));
   const fullChain=qualified.some(c=>b.fellings.some(f=>f.actor===c.actor&&f.tick>c.tick&&f.order===null));
   const status=variant==='site-prepared'?(b.fellings.length?'prepared-chain-demonstrated':'prepared-chain-not-demonstrated'):
    variant==='site-no-flint'?(b.crafts.length||b.fellings.length?'unexpected-output':'negative-control-held'):
    fullChain?'raw-to-felling-demonstrated':qualified.length?'raw-to-craft-only':'raw-to-craft-not-demonstrated';
   console.log('PURPOSEFUL_EVIDENCE '+JSON.stringify({seed,variant,status,ticks:b.after.tick-b.before.tick,
    crafts:b.crafts,qualified:qualified.length,fullChain,harvests:b.harvests,fellings:b.fellings,
    blocked:b.decisions.filter(d=>d.blocked).length,firstDecisions:b.decisions.slice(0,12),
    lastDecisions:b.decisions.slice(-4),firstScore:b.firstScores.find(s=>s.actor===b.sponsorId),
    namedTrips:b.decisions.filter(d=>d.chosen==='gather_for_site'&&d.building===b.before.site?.id&&d.item&&d.count!==null),
    before:b.before,after:b.after,parity:true}));
   expect(b.unexplained).toHaveLength(0);
   for(const h of b.harvests){
    expect(h.credit).toBe(h.debit);
    if(h.requested!==null){
     expect(h.requested).toBe(1);
     expect(h.debit).toBeLessThanOrEqual(Math.max(0,h.requested-h.heldBefore));
    }
   }
   expect(b.firstScores.some(s=>s.actor===b.sponsorId),'real initial scorer').toBe(true);
   for(const d of b.decisions.filter(d=>d.chosen==='gather_for_site'&&d.building===b.before.site?.id&&d.item&&d.count!==null)){
    expect(d.order).toBeNull();expect(d.allowed).toBeNull();
    expect(['flint','sticks']).toContain(d.item);expect(d.count).toBe(1);
    expect(b.sourceIds[d.item!]).toBe(d.node);
   }
   for(const id of ['flint','sticks'] as const)
    expect(b.before.stock[id]!-b.after.stock[id]!).toBe(b.harvests.filter(h=>h.kind===id).reduce((n,h)=>n+h.debit,0));
   for(const c of b.crafts){
    expect(c.order).toBeNull();expect(c.before.flint-c.after.flint).toBe(1);
    expect(c.before.sticks-c.after.sticks).toBe(1);expect(c.after.axe-c.before.axe).toBe(1);
   }
   for(const s of b.strokes){expect(s.order).toBeNull();expect(s.hasAxe).toBe(true);
    expect([s.equipped.left,s.equipped.right]).toContain('handaxe');}
   for(const f of b.fellings){
    expect(f.order).toBeNull();expect(f.yield).toBe(b.before.tree!.yield);
    expect(f.carried+f.ground).toBe(f.yield);expect(f.total).toBe(f.yield);
    expect(b.crafts.some(c=>c.actor===f.actor&&c.tick<f.tick)).toBe(true);
   }
   if(variant==='site-prepared'){
    expect(crafts).toHaveLength(1);expect(b.fellings).toHaveLength(1);
   }else if(variant==='site-no-flint'){
    expect(b.crafts).toHaveLength(0);expect(b.fellings).toHaveLength(0);
    expect(b.after.tree!.progress).toBe(0);
   }
   // The three raw opportunity arms are descriptive: report whether the
   // mechanism is demonstrated, never equate a green accounting test
   // with successful procurement. No imposed choice or adjusted score.
  },20000);
 }
});
