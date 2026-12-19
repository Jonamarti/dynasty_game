import { describe, expect, it, vi } from 'vitest';
import { Brain, setExperimentalNeedleBonePickup, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { makeConfig } from '../core/Config.ts';
import { ItemPile } from '../entities/ItemPile.ts';

function fixture() {
  const sim = new Simulation(makeConfig({seed:'m16-carcass-pickup',world:{width:64,height:64},
    population:{bands:1,peoplePerBand:2},ai:{commitmentEntryPressure:0.99}}));
  sim.time.tick=Math.round(sim.config.time.ticksPerDay/2);
  const p=sim.people.find(p=>p.alive&&!p.isPlayer)!;
  p.age=30*p.daysPerYear;
  p.armsTaken=0;
  p.knownTech.clear();
  p.knownTech.add('bone_working');
  for(const [item,count] of p.inventory.entries())p.inventory.remove(item,count);
  for(const k of ['hunger','thirst','cold','fatigue'] as const)p.needs[k]=0;
  p.order=null;p.action='idle';p.commitment=null;
  for(const a of sim.animals)a.alive=false;
  sim.nodes.length=0;sim.nodesById.clear();sim.nodeHash.rebuild(sim.nodes);
  for(const t of sim.trees){t.standing=false;t.fruit=0;}
  const pile=new ItemPile(p.x,p.y,null,sim.time.tick);
  pile.contents.add('bone',3);pile.contents.add('sinew',2);
  sim.piles.push(pile);sim.pilesById.set(pile.id,pile);sim.pileHash.rebuild(sim.piles);
  return {sim,p,pile};
}


function offers(sim: Simulation, person: ReturnType<typeof fixture>['p']) {
  const brain = (sim as unknown as { brain: Brain }).brain;
  const score = brain.score.bind(brain);
  const rows: ReturnType<Brain['score']>[] = [];
  vi.spyOn(brain, 'score').mockImplementation((actor, ctx: BrainContext) => {
    const row = score(actor, ctx);
    if (actor === person) rows.push(row);
    return row;
  });
  return rows;
}

describe('#234: bounded autonomous bone pickup for a needle', () => {
  it('moves only the two missing bones through the actual action and leaves sinew alone', () => {
    const { sim, p, pile } = fixture();
    const rows = offers(sim, p);
    setExperimentalNeedleBonePickup(sim.world, true);
    for (let i = 0; i < 250 && pile.contents.count('bone') === 3; i++) sim.step();
    expect(rows.some(r => r.found.pickupPile === pile && r.found.pickupItem === 'bone' &&
      r.found.pickupCount === 2)).toBe(true);
    expect(pile.contents.count('bone')).toBe(1);
    expect(pile.contents.count('sinew')).toBe(2);
    expect(p.inventory.count('bone')).toBe(2);
  });
  it('sizes pickup from the real deficit, not the pile size', () => {
    const { sim, p, pile } = fixture();
    p.inventory.add('bone', 1);
    const rows = offers(sim, p);
    setExperimentalNeedleBonePickup(sim.world, true);
    for (let i = 0; i < 250 && pile.contents.count('bone') === 3; i++) sim.step();
    expect(rows.some(r => r.found.pickupPile === pile && r.found.pickupCount === 1)).toBe(true);
    expect(pile.contents.count('bone')).toBe(2);
  });
  it.each(['off', 'has needle', 'one bone available', 'no knowledge', 'one free slot'] as const)(
    'does not offer bone pickup: %s', (control) => {
      const { sim, p, pile } = fixture();
      if (control !== 'off') setExperimentalNeedleBonePickup(sim.world, true);
      if (control === 'has needle') p.inventory.add('needle', 1);
      if (control === 'one bone available') pile.contents.remove('bone', 2);
      if (control === 'no knowledge') p.knownTech.delete('bone_working');
      if (control === 'one free slot') p.inventory.add('sticks', p.carryCapacity - 1);
      const rows = offers(sim, p);
      for (let i = 0; i < 12; i++) sim.step();
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.some(r => r.found.pickupPile === pile && r.found.pickupItem === 'bone')).toBe(false);
    });
});
