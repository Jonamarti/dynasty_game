import { describe, expect, it } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Animal } from '../entities/Animal.ts';
import { Person } from '../entities/Person.ts';
import { PlaceMemory } from '../social/PlaceMemory.ts';
import { RNG } from '../core/RNG.ts';
import { SpatialHash } from '../core/SpatialHash.ts';

function fixture() {
  const rng = new RNG('observed-quarry-identity');
  const person = new Person('Hunter', 10, 10, 1, rng);
  person.placeMemory = new PlaceMemory(64, 64);
  const animalHash = new SpatialHash<Animal>(4);
  const world = { sameRegion: (_x: number, _y: number, tx: number) => tx < 40 };
  const ctx = { animalHash, world, sightRadius: 5 } as unknown as BrainContext;
  const brain = new Brain() as unknown as {
    findQuarry: (p: Person, c: BrainContext, anchor: null, reach: number, desperate: boolean) => Animal | null;
  };
  const add = (species: Animal['species'], x: number, y: number) => {
    const a = new Animal(species,x,y,1,rng);
    animalHash.insert(a);
    return a;
  };
  return { person, add, find: () => brain.findQuarry(person,ctx,null,0,true) };
}

describe('#234 V3: represented knowledge at the actual quarry lookup', () => {
  it('does not turn a remembered hare into an unseen deer in the same patch', () => {
    const f=fixture();
    f.person.placeMemory.remember('herd:hare',20,10,1,1);
    f.add('deer',20.2,10);
    expect(f.find()).toBeNull();
  });
  it('can pick a matching unseen hare even if an unseen deer is closer to its marker', () => {
    const f=fixture();
    f.person.placeMemory.remember('herd:hare',20,10,1,1);
    f.add('deer',20.1,10);
    const hare=f.add('hare',20.8,10);
    expect(f.find()).toBe(hare);
  });
  it('keeps a visible deer legal and preferred over a distant remembered hare', () => {
    const f=fixture();
    f.person.placeMemory.remember('herd:hare',20,10,1,1);
    f.add('hare',20.4,10);
    const deer=f.add('deer',13,10);
    expect(f.find()).toBe(deer);
  });
  it('does not turn a stale same-species marker into an unseen target beyond its patch', () => {
    const f=fixture();
    f.person.placeMemory.remember('herd:hare',20,10,1,1);
    f.add('hare',21.4,10);
    expect(f.find()).toBeNull();
  });
});
