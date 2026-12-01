/** One intake-exit contract shared with the existing shelter executor.
 * This is a feasibility guard, not a cold, hunger or thirst balance change. */
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import { ITEMS } from '../entities/Item.ts';
import { hydrationOf, knowsPoisonous } from '../core/Macros.ts';
import { isUnderRoof } from '../systems/LifeSystem.ts';

const SHELTER_THIRST_EXIT=45;
const SHELTER_HUNGER_EXIT=55;
export function shelterIntakeBreak(person:Person):boolean {
 return person.needs.thirst>SHELTER_THIRST_EXIT||person.needs.hunger>SHELTER_HUNGER_EXIT;
}

/** Only an already reached shelter, a currently true exit condition and a
 * concrete scored direct intake option. Travelling to protection, unknown
 * food/water, care/threat responses, children and explicit orders are not
 * changed here. A scored route is still rechecked by its ordinary executor. */
export function futileLocalShelter(person:Person,shelter:Building|null,
 scores:readonly {id:string;score:number}[],foodId:string|null,hasWater:boolean,continentalWater:boolean):boolean {
 if(!shelter||person.isPlayer||person.isChild||person.order!==null||!shelterIntakeBreak(person)||
    !shelter.contains(person.x,person.y)||(shelter.def.roofed&&!isUnderRoof(shelter,person.x,person.y)))return false;
 const scored=(id:string)=>scores.some(row=>row.id===id&&row.score>0);
 if(!scored('shelter'))return false;
 const thirsty=person.needs.thirst>SHELTER_THIRST_EXIT;
 if(thirsty&&hasWater&&scored('drink'))return true;
 if(foodId===null||person.inventory.count(foodId)<=0||knowsPoisonous(person,foodId)||!scored('eat'))return false;
 return (thirsty&&hydrationOf(foodId,continentalWater)>0)||
   (person.needs.hunger>SHELTER_HUNGER_EXIT&&(ITEMS[foodId]?.nutrition??0)>0);
}
