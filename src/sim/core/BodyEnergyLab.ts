/** Disposable experimental sidecar, explicitly enabled by headless harness only.
 * Never save, load or merge this adapter. Only adult founders enrolled at
 * start receive reserve accounting. Children, new adults and births remain
 * on the original physiology. No persistent or global config changes.
 */
import type { Person } from '../entities/Person.ts';
import { createBody, receive, elapse, condition, POLICY, EXERTION, type EnergyState, type EnergyPolicy } from './ExperimentalBodyEnergy.ts';

interface Entry {
  state:EnergyState; initial:number; intake:number; deposited:number;
  repaid:number; overflow:number; demand:number; drawn:number; uncovered:number;
  damage:number; minimum:number; shiverDemand:number;
}
let lab: { entries:Map<Person,Entry>; policy:Readonly<EnergyPolicy>;
  ticksPerDay:number; variableExpenditure:boolean } | null = null;
export function beginBodyEnergyLab(people:readonly Person[], options:{
  ticksPerDay:number; hungerRate:number; criticalDamage:number;
  reserveDays?:number; variableExpenditure?:boolean;
}):void {
  if(lab)throw new Error('Body-energy lab already active');
  if(!Number.isSafeInteger(options.ticksPerDay)||options.ticksPerDay<=0)throw new RangeError('invalid ticks per day');
  const base=options.hungerRate*options.ticksPerDay;
  const policy={...POLICY,basePerDay:base,appetitePerDay:base,damagePerDeficitDay:options.criticalDamage*options.ticksPerDay};
  const entries=new Map<Person,Entry>();
  for(const person of people){
    if(!person.alive||person.isChild)continue;
    const state=createBody({reserveDays:options.reserveDays??5,hunger:person.needs.hunger},policy);
    entries.set(person,{state,initial:state.reserve,intake:0,deposited:0,repaid:0,overflow:0,demand:0,drawn:0,uncovered:0,damage:0,minimum:state.reserve,shiverDemand:0});
  }
  lab={entries,policy,ticksPerDay:options.ticksPerDay,variableExpenditure:options.variableExpenditure??false};
}
export function endBodyEnergyLab():void {lab=null;}
/** Fraction of maximum shiver expenditure actually affordable after ordinary expenditure.
 * Reserve units, not appetite; no borrowing heat from future intake. */
export function labThermalFuelFraction(person:Person,needFactor:number,maxExtra:number):number|null {
  const entry=lab?.entries.get(person);
  if(!lab||!entry)return null;
  const base=lab.policy.basePerDay/lab.ticksPerDay*needFactor;
  const normal=base*(lab.variableExpenditure?(EXERTION[person.action]??1):1);
  const maxCost=base*maxExtra;
  return maxCost>0?Math.max(0,Math.min(1,(entry.state.reserve-normal)/maxCost)):0;
}
/** null means exact original hunger behaviour; zero is enrolled, no damage. */
export function spendLabEnergy(person:Person,needFactor:number,extraMultiplier=0):number|null {
  const entry=lab?.entries.get(person);
  if(!lab||!entry)return null;
  const result=elapse({...entry.state,hunger:person.needs.hunger},1/lab.ticksPerDay,{
    activity:person.action,variableExpenditure:lab.variableExpenditure,needFactor,extraMultiplier,
  },lab.policy);
  entry.state={...result.state,hunger:person.needs.hunger};
  entry.shiverDemand+=lab.policy.basePerDay/lab.ticksPerDay*needFactor*extraMultiplier;
  entry.demand+=result.demand;entry.drawn+=result.drawn;entry.uncovered+=result.uncovered;
  entry.damage+=result.damage;entry.minimum=Math.min(entry.minimum,entry.state.reserve);
  return result.damage;
}
/** Called once after a successful actual meal and its existing illness roll. */
export function creditLabFood(person:Person,assimilated:number):void {
  const entry=lab?.entries.get(person);
  if(!lab||!entry)return;
  const result=receive({...entry.state,hunger:person.needs.hunger},assimilated,lab.policy);
  entry.state={...result.state,hunger:person.needs.hunger};
  entry.intake+=assimilated;entry.deposited+=result.deposited;entry.repaid+=result.repaid;entry.overflow+=result.overflow;
}
export function bodyEnergyLabRows(){
  if(!lab)return [];
  return [...lab.entries].map(([person,e])=>({id:person.id,alive:person.alive,death:person.causeOfDeath,
    hunger:person.needs.hunger,health:person.health,age:person.years,
    ...condition(e.state,lab!.policy),reserve:e.state.reserve,debt:e.state.debt,initial:e.initial,
    intake:e.intake,deposited:e.deposited,repaid:e.repaid,overflow:e.overflow,
    demand:e.demand,shiverDemand:e.shiverDemand,drawn:e.drawn,uncovered:e.uncovered,damage:e.damage,
    minimum:e.minimum,minimumDays:e.minimum/lab!.policy.basePerDay,
    accountingError:Math.max(Math.abs(e.initial+e.deposited-e.drawn-e.state.reserve),
      Math.abs(e.uncovered-e.repaid-e.state.debt),Math.abs(e.intake-e.deposited-e.repaid-e.overflow),Math.abs(e.demand-e.drawn-e.uncovered)),
  }));
}
