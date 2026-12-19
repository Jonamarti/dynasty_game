import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { makeConfig } from '../core/Config.ts';
import { ItemPile } from '../entities/ItemPile.ts';

function fixture(full=false) {
  const sim = new Simulation(makeConfig({seed:'m16-carcass-pickup',world:{width:64,height:64},
    population:{bands:1,peoplePerBand:2},ai:{commitmentEntryPressure:0.99}}));
  sim.time.tick=Math.round(sim.config.time.ticksPerDay/2);
  const p=sim.people.find(p=>p.alive&&!p.isPlayer)!;
  p.age=30*p.daysPerYear;
  p.armsTaken=0;
  p.knownTech.add('bone_working');
  for(const [item,count] of p.inventory.entries())p.inventory.remove(item,count);
  for(const k of ['hunger','thirst','cold','fatigue'] as const)p.needs[k]=0;
  p.order=null;p.action='idle';p.commitment=null;
  for(const a of sim.animals)a.alive=false;
  sim.nodes.length=0;sim.nodesById.clear();sim.nodeHash.rebuild(sim.nodes);
  for(const t of sim.trees){t.standing=false;t.fruit=0;}
  if(full)p.inventory.add('sticks',p.carryCapacity);
  const pile=new ItemPile(p.x,p.y,null,sim.time.tick);
  pile.contents.add('bone',3);pile.contents.add('sinew',2);
  sim.piles.push(pile);sim.pilesById.set(pile.id,pile);sim.pileHash.rebuild(sim.piles);
  return {sim,p,pile};
}

describe('#234 dropped crafting material: diagnostic of current scoring versus transfer',()=>{
  it('does not currently offer nearby bone or sinew to an idle knowledgeable adult with space',()=>{
    const {sim,p,pile}=fixture();
    const brain=(sim as unknown as {brain:Brain}).brain;
    const score=brain.score.bind(brain);
    const results: ReturnType<Brain['score']>[]=[];
    vi.spyOn(brain,'score').mockImplementation((actor,ctx:BrainContext)=>{
      const row=score(actor,ctx);
      if(actor===p)results.push(row);
      return row;
    });
    for(let i=0;i<20;i++)sim.step();
    expect(results.length).toBeGreaterThan(0);
    expect(results.every(r=>r.found.pickupPile!==pile||!['bone','sinew'].includes(r.found.pickupItem??''))).toBe(true);
    expect(p.inventory.count('bone')).toBe(0);
    expect(pile.contents.count('bone')).toBe(3);
  });
  it('transfers exactly two bones when explicitly ordered, without moving sinew',()=>{
    const {sim,p,pile}=fixture();
    expect(sim.order(p,'pickup',{pileId:pile.id,itemId:'bone',count:2})).toBe(true);
    for(let i=0;i<5;i++)sim.step();
    expect(p.inventory.count('bone')).toBe(2);
    expect(pile.contents.count('bone')).toBe(1);
    expect(pile.contents.count('sinew')).toBe(2);
  });
  it('does not transfer when the ordered collector is full',()=>{
    const {sim,p,pile}=fixture(true);
    sim.order(p,'pickup',{pileId:pile.id,itemId:'bone',count:2});
    for(let i=0;i<5;i++)sim.step();
    expect(p.inventory.count('bone')).toBe(0);
    expect(pile.contents.count('bone')).toBe(3);
  });
});
