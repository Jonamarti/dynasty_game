import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { toExecutionRecord } from '../persistence/ExecutionRecords.ts';

function fixture() {
  const sim = new Simulation({ seed: 'm16-ground-pile-bounds',
    world: { width:48, height:48, predators:0, gameHerds:0 },
    population: { bands:1, peoplePerBand:4 } });
  sim.possessFirst();
  return sim;
}

function roundtrip(sim: Simulation) {
  const restored = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(sim))));
  expect(restored.idSnapshot()).toEqual(sim.idSnapshot());
  expect(restored.piles.map(p=>({id:p.id,x:p.x,y:p.y,owner:p.ownerId,goods:p.contents.entries()})))
    .toEqual(sim.piles.map(p=>({id:p.id,x:p.x,y:p.y,owner:p.ownerId,goods:p.contents.entries()})));
  for (const p of restored.piles) {
    expect(restored.pilesById.get(p.id)).toBe(p);
    expect(restored.world.inBounds(p.x,p.y)).toBe(true);
  }
  return restored;
}

describe('M16 #73: ground piles stay on valid terrain', () => {
  it('keeps the measured hunting overflow inside the east edge, with both yields', () => {
    const sim=fixture(), x=sim.world.width-0.42851176527695, y=12.39308578685905;
    const before=toExecutionRecord(sim);
    const count=sim.piles.length;
    expect(sim.world.inBounds(x,y)).toBe(true);
    sim.dropAt(x,y,'hide',1);
    sim.dropAt(x,y,'fat',2);
    expect(sim.piles).toHaveLength(count+1);
    const pile=sim.piles.at(-1)!;
    expect([pile.x,pile.y,pile.ownerId]).toEqual([sim.world.width-1,12,null]);
    expect(pile.contents.entries()).toEqual([['hide',1],['fat',2]]);
    expect(toExecutionRecord(sim)).toEqual(before);
    roundtrip(sim);
  });

  it('keeps ordinary nearest-integer placement and the existing nearby-pile merge', () => {
    const sim=fixture(), count=sim.piles.length;
    sim.dropAt(18.6,20.2,'sticks',2);
    sim.dropAt(18.8,20.4,'flint',1);
    expect(sim.piles).toHaveLength(count+1);
    const pile=sim.piles.at(-1)!;
    expect([pile.x,pile.y]).toEqual([19,20]);
    expect(pile.contents.entries()).toEqual([['sticks',2],['flint',1]]);
  });

  it.each([[0.01,0.01],[47.99,0.01],[0.01,47.99],[47.99,47.99]])(
    'keeps repeat drops at corner (%s,%s) in one pile', (x,y)=>{
      const sim=fixture(), count=sim.piles.length;
      sim.dropAt(x,y,'hide',1);
      const pile=sim.piles.at(-1)!;
      sim.dropAt(x,y,'fat',2);
      expect(sim.piles).toHaveLength(count+1);
      expect(sim.piles.at(-1)).toBe(pile);
      expect(sim.world.inBounds(pile.x,pile.y)).toBe(true);
      expect(pile.contents.entries()).toEqual([['hide',1],['fat',2]]);
      roundtrip(sim);
    });

  it('moves an explicit player drop without losing goods or owner identity', () => {
    const sim=fixture(), p=sim.player!;
    p.x=sim.world.width-0.1; p.y=sim.world.height-0.1;
    sim.peopleHash.rebuild(sim.people);
    p.inventory.add('sticks',2);
    const held=p.inventory.count('sticks'), count=sim.piles.length;
    const pile=sim.drop(p,'sticks',1)!;
    expect(pile).not.toBeNull();
    expect(pile.ownerId).toBe(p.id);
    expect([pile.x,pile.y]).toEqual([sim.world.width-1,sim.world.height-1]);
    expect(sim.drop(p,'sticks',1)).toBe(pile);
    expect(sim.piles).toHaveLength(count+1);
    expect(p.inventory.count('sticks')).toBe(held-2);
    expect(pile.contents.count('sticks')).toBe(2);
    roundtrip(sim);
  });

  it('rejects a truly invalid source instead of hiding it in a valid pile', () => {
    const sim=fixture(), count=sim.piles.length;
    const ids=sim.idSnapshot();
    for (const [x,y] of [[sim.world.width,10],[-0.1,10],[10,sim.world.height],[NaN,10]]) {
      expect(()=>sim.dropAt(x!,y!,'hide',1)).toThrow('ground pile source outside terrain');
    }
    expect(sim.piles).toHaveLength(count);
    expect(sim.idSnapshot()).toEqual(ids);
  });
});
