/** Headless-only, adult-founder sidecar. Off means no simulation state changes.
 * Active state is intentionally not serialized; never save/load this experiment. */
import type { Person } from '../entities/Person.ts';
import { advanceThermal, MAX_SHIVER_ENERGY_EXTRA, type ThermalState, type ThermalEnvironment } from './ExperimentalThermal.ts';
import { labThermalFuelFraction } from './BodyEnergyLab.ts';
type Entry={state:ThermalState;ticks:number;shiverTicks:number;maxDebt:number;extraMultiplierSum:number};
let entries:Map<Person,Entry>|null=null;
export function beginThermalLab(people:readonly Person[],ticksPerDay:number,initialCoreDebt=0):void{
 if(entries)throw new Error('thermal lab already active');
 if(ticksPerDay!==240||!Number.isFinite(initialCoreDebt)||initialCoreDebt<0||initialCoreDebt>100)throw new RangeError('thermal lab requires 240 ticks/day and valid initial debt');
 entries=new Map();
 for(const p of people)if(p.alive&&!p.isChild&&!p.isPlayer)entries.set(p,{
  state:{discomfort:p.needs.cold,coreDebt:initialCoreDebt},ticks:0,shiverTicks:0,maxDebt:initialCoreDebt,extraMultiplierSum:0});
}
export function endThermalLab():void{entries=null;}
export function stepThermalLab(p:Person,env:Omit<ThermalEnvironment,'fuelFraction'>,needFactor:number){
 const entry=entries?.get(p);
 if(!entry)return null;
 const fuelFraction=labThermalFuelFraction(p,needFactor,MAX_SHIVER_ENERGY_EXTRA);
 if(fuelFraction===null)throw new Error('thermal lab requires actual body-energy enrollment');
 const r=advanceThermal(entry.state,{...env,fuelFraction});
 entry.state=r.state;entry.ticks++;if(r.shiver>0)entry.shiverTicks++;
 entry.maxDebt=Math.max(entry.maxDebt,r.state.coreDebt);entry.extraMultiplierSum+=r.extraMultiplier;
 // Legacy Brain/ActionSystem still sees one need. Keep urgent core debt visible
 // even after surface chill clears; only core debt drives gradual exposure harm.
 return {coldNeed:Math.max(r.state.discomfort,r.state.coreDebt),coreDebt:r.state.coreDebt,extraMultiplier:r.extraMultiplier};
}
export function thermalLabRows(){
 return entries?[...entries].map(([p,e])=>({id:p.id,alive:p.alive,death:p.causeOfDeath,...e.state,ticks:e.ticks,shiverTicks:e.shiverTicks,maxDebt:e.maxDebt,extraMultiplierSum:e.extraMultiplierSum})):[];
}
