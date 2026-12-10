import {describe,expect,it} from 'vitest';
import {SUPPLY_SEEDS,SUPPLY_VARIANTS,runSupplyTrial} from '../../../tools/m16-isolated-construction-supply.ts';

describe('#182 autonomous material procurement and delivery to a known construction site',()=>{
 for(const seed of SUPPLY_SEEDS)for(const variant of SUPPLY_VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=runSupplyTrial(seed,variant,'clean'),b=runSupplyTrial(seed,variant,'observed');
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   expect(b.before.site.remaining).toBe(6);
   expect(b.after.site.exists).toBe(true);
   expect(b.unexplainedSourceChanges).toHaveLength(0);
   for(const g of b.acquisitions){
    expect(g.credit,'actual source debit equals pack credit').toBe(g.debit);
   }
   for(const d of b.deliveries){
    expect(d.debit,'actual pack debit equals construction credit').toBe(d.credit);
   }
   const collected=b.acquisitions.reduce((n,g)=>n+g.debit,0);
   const delivered=b.deliveries.reduce((n,d)=>n+d.credit,0);
   const freeChoice=(d:typeof b.decisions[number])=>d.order===null&&d.allowed===null;
   const gatherChoice=b.decisions.some(d=>freeChoice(d)&&
    (variant==='ground-stocked'?d.chosen==='pickup'&&d.pileId===b.sourceId:
     d.chosen==='gather_for_site'&&d.nodeId===b.sourceId&&d.buildingId===b.before.site.id));
   const haulChoice=b.decisions.some(d=>freeChoice(d)&&d.chosen==='haul'&&d.buildingId===b.before.site.id);
   const buildChoice=b.decisions.some(d=>freeChoice(d)&&d.chosen==='build'&&d.buildingId===b.before.site.id);
   // Log the measured boundary even if autonomous behaviour is missing.
   console.log('SUPPLY_EVIDENCE '+JSON.stringify({seed,variant,elapsed:b.after.tick-b.before.tick,
    initialSource:b.before.source,finalSource:b.after.source,collected,delivered,
    initialTotal:b.before.total,finalTotal:b.after.total,site:b.after.site,
    gatherChoice,haulChoice,buildChoice,acquisitions:b.acquisitions,deliveries:b.deliveries,
    workTicks:b.work.length,parity:true}));
   expect(b.before.source-b.after.source).toBe(collected);
   expect(b.after.site.sticks-b.before.site.sticks).toBe(delivered);
   if(variant==='no-source'){
    expect(collected).toBe(0);expect(delivered).toBe(0);
    expect(b.after.site.progress).toBe(0);expect(b.after.site.complete).toBe(false);
    expect(b.after.tick-b.before.tick).toBe(b.limit);
   }else{
    expect(gatherChoice,'unrestricted acquisition decision').toBe(true);
    expect(haulChoice,'unrestricted haul decision').toBe(true);
    expect(b.acquisitions.length).toBeGreaterThan(0);
    expect(b.deliveries.length).toBeGreaterThan(0);
    expect(b.deliveries.some(d=>d.order===null&&b.acquisitions.some(g=>g.actor===d.actor&&
     g.order===null&&g.tick<d.tick)),'same autonomous actor acquired and delivered material').toBe(true);
    if(variant==='node-short'){
     expect(collected).toBe(4);expect(delivered).toBe(4);
     expect(b.after.site.remaining).toBe(2);expect(b.after.site.progress).toBe(0);
     expect(b.after.site.complete).toBe(false);
    }else{
     expect(delivered).toBe(6);expect(b.after.site.remaining).toBe(0);
     expect(buildChoice,'unrestricted build decision').toBe(true);
     expect(b.work.some(w=>w.order===null&&w.ready&&w.to>w.from)).toBe(true);
     expect(b.after.site.complete).toBe(true);
     expect(b.work.filter(w=>w.complete)).toHaveLength(1);
    }
   }
  },20000);
 }
});
