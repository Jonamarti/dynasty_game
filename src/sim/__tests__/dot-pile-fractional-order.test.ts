import {describe,expect,it} from 'vitest';
import { pickupRefusal } from '../core/Carry.ts';
import { pickupFixture, pileAt } from './m16-pickup-fixture.ts';
function fixture(seed:string, fill:number){
 const {sim,person}=pickupFixture(seed);person.age=25*person.daysPerYear;person.pregnant=false;person.transportCapacity=0;
 expect(person.carryCapacity).toBe(10);person.inventory.add('sticks',6);person.inventory.add('apple',fill-6);expect(person.carrying).toBe(fill);
 const pile=pileAt(sim,person.x,person.y,[['berries',0.5]]);return {sim,person,pile};
}
function ordered(s:ReturnType<typeof fixture>){
 const {sim,person,pile}=s;expect(sim.order(person,'pickup',{pileId:pile.id,itemId:'berries',count:0.5})).toBe(true);
 for(let t=0;t<10&&person.order!==null;t++)sim.step();expect(person.order).toBeNull();
}
describe('fractional bulk pickup at the same actual remaining capacity',()=>{
 it('direct transfer and actual ordered pickup must agree for a positive divisible remainder',()=>{
  const a=fixture('mixed-fraction-order',9.5),b=fixture('mixed-fraction-order',9.5);
  expect(a.sim.takeFromPile(a.person,a.pile,'berries',0.5)).toBe(0.5);
  ordered(b);expect(b.person.inventory.count('berries')).toBe(0.5);expect(b.pile.contents.count('berries')).toBe(0);expect(b.person.carrying+b.pile.contents.total).toBe(10);
 });
 it('full capacity preserves both direct and ordered source',()=>{
  const a=fixture('mixed-fraction-order',10),b=fixture('mixed-fraction-order',10);
  expect(a.sim.takeFromPile(a.person,a.pile,'berries',0.5)).toBe(0);ordered(b);expect(b.person.inventory.count('berries')).toBe(0);expect(b.pile.contents.count('berries')).toBe(0.5);
 });
 it('whole container retains whole-unit capacity refusal',()=>{
  const {sim,person}=fixture('mixed-fraction-order',9.5);expect(pickupRefusal(person,sim.config.carry,'bundle')).not.toBeNull();
 });
});
