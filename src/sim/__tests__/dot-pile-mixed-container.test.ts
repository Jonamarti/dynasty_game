import {describe,expect,it} from 'vitest';
import {pickupFixture,pileAt} from './m16-pickup-fixture.ts';
function fixture(reverse:boolean) {
 const {sim,person}=pickupFixture('mixed-fraction-order');
 person.age=25*person.daysPerYear;person.pregnant=false;person.transportCapacity=0;
 expect(person.carryCapacity).toBe(10);person.inventory.add('sticks',6);person.inventory.add('apple',3.5);
 expect(person.carrying).toBe(9.5);expect(person.equipment.back).toBeFalsy();
 const entries:[string,number][]=[['basket',1],['berries',0.5]];
 const pile=pileAt(sim,person.x,person.y,reverse?entries.reverse():entries);
 expect(sim.order(person,'pickup',{pileId:pile.id})).toBe(true);
 for(let t=0;t<10&&person.order!==null;t++)sim.step();
 expect(person.order).toBeNull();
 return {basket:person.inventory.count('basket'),berries:person.inventory.count('berries'),
  groundBasket:pile.contents.count('basket'),groundBerries:pile.contents.count('berries'),
  carrying:person.carrying,capacity:person.carryCapacity,back:person.equipment.back??null};
}
describe('bulk pickup cannot split a container to fit a fractional food space',()=>{
 it.each([false,true])('keeps the basket whole, reverse=%s',reverse=>{
  const observed=fixture(reverse);console.log('mixed pile witness',JSON.stringify({reverse,...observed}));
  expect(observed).toEqual({basket:0,berries:.5,groundBasket:1,groundBerries:0,carrying:10,capacity:10,back:null});
 });
});

it('named physical transfer cannot create a fraction of a container',()=>{
 const {sim,person}=pickupFixture('named-basket-fraction');
 person.age=25*person.daysPerYear;person.pregnant=false;person.transportCapacity=0;
 person.inventory.add('sticks',6);person.inventory.add('apple',3.5);
 const pile=pileAt(sim,person.x,person.y,[['basket',1]]);
 expect(sim.takeFromPile(person,pile,'basket',.5)).toBe(0);
 expect(person.inventory.count('basket')).toBe(0);
 expect(pile.contents.count('basket')).toBe(1);
 expect(person.equipment.back).toBeFalsy();
 expect(person.carryCapacity).toBe(10);
});
it('a whole basket still equips after the actual whole unit is transferred',()=>{
 const {sim,person}=pickupFixture('whole-basket');
 person.age=25*person.daysPerYear;person.pregnant=false;person.transportCapacity=0;
 person.inventory.add('sticks',6);person.inventory.add('apple',3);
 const pile=pileAt(sim,person.x,person.y,[['basket',1],['berries',.5]]);
 expect(sim.order(person,'pickup',{pileId:pile.id})).toBe(true);
 for(let t=0;t<10&&person.order!==null;t++)sim.step();
 expect(person.order).toBeNull();
 expect(person.inventory.count('basket')).toBe(1);
 expect(person.inventory.count('berries')).toBe(.5);
 expect(pile.contents.total).toBe(0);
 expect(person.equipment.back).toEqual({item:'basket',count:1});
 expect(person.carryCapacity).toBe(34);
});
