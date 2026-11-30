import { describe, expect, it } from 'vitest';
import type { Person } from '../src/sim/entities/Person.ts';
import { DecisionCycleWatch, family } from './m16-decision-cycles.ts';
function actor():Person {return {id:1,x:0,y:0,action:'sleep',needs:{hunger:65,thirst:60,fatigue:80,cold:0},commitment:null} as unknown as Person;}
describe('mortality decision observer',()=>{
  it('distinguishes needs, and does not presume all take or exploration is for food',()=>{
    expect(family('sleep',null)).toBe('rest');expect(family('take',null)).toBe('take');
    expect(family('explore','thirst')).toBe('thirst');
  });
  it('detects actual alternating choices and repeated immediate stops',()=>{
    const w=new DecisionCycleWatch(240),p=actor();
    for(let i=1;i<=8;i++){
      const a=i%2?'sleep':'forage';w.choice(p,i,a);w.stop(p,i,a,'hungry');
      const b=w.beforeExecute(p,i);w.afterExecute(p,b);
    }
    const r=w.finishAll();
    expect(r.totals.alternatingWindows).toBe(1);
    expect(r.totals.lowObservedReliefAlternatingWindows).toBe(1);
    expect(r.totals.immediateStopCalls).toBe(8);
    expect(r.pairCounts['hunger|rest']).toBe(5);
  });
  it('distinguishes a cycle with measurable need relief from a low-relief candidate',()=>{
    const w=new DecisionCycleWatch(240),p=actor();
    for(const [i,a] of ['sleep','forage','sleep','forage'].entries()){
      w.choice(p,i+1,a);const b=w.beforeExecute(p,i+1);p.needs.hunger-=3;w.afterExecute(p,b);
    }
    const r=w.finishAll();
    expect(r.totals.alternatingWindows).toBe(1);
    expect(r.totals.lowObservedReliefAlternatingWindows??0).toBe(0);
  });
  it('does not count repeated decisions for the same family as alternating',()=>{
    const w=new DecisionCycleWatch(240),p=actor();
    for(let i=0;i<8;i++)w.choice(p,i+1,i%2?'sleep':'rest');
    expect(w.finishAll().totals.alternatingWindows??0).toBe(0);
  });
});
