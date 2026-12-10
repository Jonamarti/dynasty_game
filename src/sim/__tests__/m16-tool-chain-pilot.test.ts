import {describe,expect,it} from 'vitest';
import {TOOL_SEEDS,TOOL_VARIANTS,runToolTrial} from '../../../tools/m16-182-tool-chain.ts';

describe('#182 autonomous manufacture, acquisition and effective use of a handaxe',()=>{
 for(const seed of TOOL_SEEDS)for(const variant of TOOL_VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runToolTrial(seed,variant,'clean'),b=runToolTrial(seed,variant,'observed');
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   const free=(d:typeof b.decisions[number])=>d.order===null&&d.allowed===null;
   const craftChoice=b.decisions.some(d=>free(d)&&d.chosen==='craft'&&d.recipe==='handaxe');
   const chopChoice=b.decisions.some(d=>free(d)&&d.chosen==='chop'&&d.tree===b.before.tree?.id);
   const pickupChoice=b.decisions.some(d=>free(d)&&d.chosen==='pickup'&&d.pile===b.pileId);
   console.log('TOOL_EVIDENCE '+JSON.stringify({seed,variant,ticks:b.after.tick-b.before.tick,
    craftChoice,chopChoice,pickupChoice,crafts:b.crafts,pickups:b.pickups,strokes:b.strokes.length,
    fellings:b.fellings,before:b.before,after:b.after,parity:true}));
   if(variant==='craft-ready'||variant==='craft-use-chain'){
    expect(craftChoice,'unrestricted craft choice').toBe(true);
    expect(b.crafts).toHaveLength(1);
    const c=b.crafts[0]!;
    expect(c.actor).toBe(b.sponsorId);expect(c.order).toBeNull();
    expect(c.before.flint-c.after.flint).toBe(1);
    expect(c.before.sticks-c.after.sticks).toBe(1);
    expect(c.after.axe-c.before.axe).toBe(1);
   }else expect(b.crafts).toHaveLength(0);
   if(variant==='craft-no-knowledge'||variant==='craft-missing-flint'){
    expect(craftChoice).toBe(false);expect(b.after.tick-b.before.tick).toBe(b.limit);
    expect(b.after.people.every(p=>p.pack.axe===0)).toBe(true);
   }
   if(variant==='use-ground'){
    expect(pickupChoice,'unrestricted axe acquisition').toBe(true);
    expect(b.pickups).toHaveLength(1);
    expect(b.pickups[0]!.debit).toBe(1);expect(b.pickups[0]!.credit).toBe(1);
    expect(b.pickups[0]!.order).toBeNull();
   }
   if(variant==='use-carried'||variant==='use-ground'||variant==='craft-use-chain'){
    expect(chopChoice,'unrestricted chop choice').toBe(true);
    expect(b.strokes.length,'actual felling work').toBeGreaterThan(0);
    for(const s of b.strokes){
     expect(s.order).toBeNull();expect(s.hasAxe).toBe(true);
     expect([s.equipped.left,s.equipped.right]).toContain('handaxe');
    }
    expect(b.fellings).toHaveLength(1);
    const f=b.fellings[0]!;
    expect(f.order).toBeNull();expect(f.yield).toBe(b.before.tree!.yield);
    expect(f.carried+f.ground).toBe(f.yield);
    expect(f.total).toBe(f.yield);
    expect(b.after.tree!.standing).toBe(false);
    expect(b.after.woodTotal).toBe(f.yield);
    if(variant==='craft-use-chain')
     expect(b.crafts.some(c=>c.tick<f.tick&&c.actor===f.actor),'maker actually uses the axe').toBe(true);
    if(variant==='use-ground')
     expect(b.pickups.some(c=>c.tick<f.tick&&c.actor===f.actor),'collector actually uses the axe').toBe(true);
   }else if(variant==='use-no-axe'){
    expect(chopChoice).toBe(false);expect(b.strokes).toHaveLength(0);expect(b.fellings).toHaveLength(0);
    expect(b.after.tree!.standing).toBe(true);expect(b.after.tree!.progress).toBe(0);
    expect(b.after.woodTotal).toBe(0);
   }
  },20000);
 }
});
