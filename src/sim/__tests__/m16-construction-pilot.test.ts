import {describe,expect,it} from 'vitest';
import {CONSTRUCTION_SEEDS,CONSTRUCTION_VARIANTS,runConstructionTrial} from '../../../tools/m16-182-construction-trial.ts';

describe('#182 isolated construction, autonomous work and cancellation',()=>{
 for(const seed of CONSTRUCTION_SEEDS)for(const variant of CONSTRUCTION_VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runConstructionTrial(seed,variant,'clean'),b=runConstructionTrial(seed,variant,'observed');
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   expect(b.checks).toEqual(a.checks);expect(b.retirements).toEqual(a.retirements);
   if(variant==='plan-no-roof'){
    expect(b.placed.some(p=>p.design==='lean_to'&&p.sponsor!==null),'real planner creates covered roof').toBe(true);
    expect(b.after.buildings.some(p=>p.design==='lean_to'&&!p.complete)).toBe(true);
   }else if(variant==='plan-roof-covered'){
    expect(b.placed.some(p=>p.design==='lean_to'||p.design==='mud_hut'||p.design==='windbreak')).toBe(false);
    expect(b.after.buildings.some(p=>p.id===b.target!.id&&p.complete)).toBe(true);
   }else if(variant==='work-ready'){
    expect(b.decisions.some(d=>d.chosen==='build'&&d.target===b.target!.id&&d.order===null&&d.allowed===null),
     'unrestricted autonomous build choice').toBe(true);
    expect(b.work.some(w=>w.order===null&&w.materialsReady&&w.to>w.from),'actual autonomous work').toBe(true);
    expect(b.target!.complete).toBe(true);
    expect(b.work.filter(w=>w.completed)).toHaveLength(1);
    expect(b.target!.delivered).toEqual(b.before.buildings.find(p=>p.id===b.target!.id)!.delivered);
    for(const w of b.work)expect(w.materialsAfter).toEqual(w.materialsBefore);
   }else if(variant==='work-missing-sticks'){
    expect(b.after.tick-b.before.tick).toBe(600);
    expect(b.target!.complete).toBe(false);
    expect(b.target!.progress).toBe(0);
    expect(b.work).toHaveLength(0);
    expect(b.after.stock.sticks).toBe(0);
   }else{
    const id=b.target!.id;
    const history=b.checks.map(r=>[r.day,r.exists]);
    if(variant==='retire-stalled')expect(history).toEqual([[0,true],[3,true],[6,false],[9,false]]);
    else if(variant==='retain-player')expect(history).toEqual([[0,true],[3,true],[6,true],[9,true]]);
    else expect(history).toEqual([[0,true],[3,true],[6,true],[9,false]]);
    const retirements=b.retirements.filter(r=>r.site===id);
    expect(retirements).toHaveLength(1);
    const r=retirements[0]!;
    expect(r.gone).toBe(true);
    expect(r.after).toEqual({sticks:0,thatch:0});
    expect(r.stockAfter).toEqual(r.stockBefore);
    for(const material of ['sticks','thatch'] as const){
     expect(r.drop.reduce((n,p)=>n+(p.contents[material]??0),0)).toBe(r.before[material]);
    }
    expect(r.drop).toHaveLength(2);
    expect(r.drop.every(p=>p.x===Math.round(b.target!.x)&&p.y===Math.round(b.target!.y))).toBe(true);
    if(variant!=='retain-player')expect(r.notice).toBe(true);
   }
   console.log('CONSTRUCTION_EVIDENCE '+JSON.stringify({seed,variant,elapsed:b.after.tick-b.before.tick,
    target:b.target,placed:b.placed,workTicks:b.work.length,unrestrictedChoices:b.decisions.filter(d=>d.chosen==='build'&&d.order===null&&d.allowed===null).length,
    checks:b.checks,retirements:b.retirements,parity:true}));
  },20000);
 }
});
