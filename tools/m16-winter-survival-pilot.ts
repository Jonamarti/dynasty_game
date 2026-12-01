/** Experimental observation only: no game rules, RNG streams, baselines or production settings changed. */
import { writeFileSync } from 'node:fs';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { Brain, type BrainContext } from '../src/sim/ai/Brain.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import { ITEMS } from '../src/sim/entities/Item.ts';
import { knowsPoisonous } from '../src/sim/core/Macros.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';

const seed = process.env.PILOT_SEED;
if (!seed) throw new Error('PILOT_SEED required');
const arms = [
  { id: 'solo-normal', bands: 1, people: 12, research: true, snow: true },
  { id: 'solo-no-new-research', bands: 1, people: 12, research: false, snow: true },
  { id: 'solo-no-snow-burial', bands: 1, people: 12, research: false, snow: false },
  { id: 'solo-lower-demand', bands: 1, people: 6, research: false, snow: true },
  { id: 'three-bands-same-target-population', bands: 3, people: 4, research: false, snow: true },
  { id: 'solo-lower-hunger', bands: 1, people: 12, research: false, snow: true, hungerRate: 0.04125 },
  { id: 'solo-lower-thirst', bands: 1, people: 12, research: false, snow: true, thirstRate: 0.05625 },
] as const;
type Counts = Record<string, number>;
function increment(counts: Counts, key: string, value = 1) { counts[key] = (counts[key] ?? 0) + value; }
const foodEnergy = (id: string, n: number) => id === 'toxic_berries' ? 0 : (ITEMS[id]?.nutrition ?? 0) * n;
const energy = (entries: readonly (readonly [string, number])[]) => entries.reduce((sum, [id, n]) => sum + foodEnergy(id, n), 0);
const foodVerbs = new Set(['eat','forage','pick','hunt','reap','take','pickup']);
const reports = [];
for (const arm of arms) {
  telemetry.reset(); telemetry.enable();
  const sim = new Simulation({
    seed, world: { predators: 0, snowBuries: arm.snow },
    population: { bands: arm.bands, peoplePerBand: arm.people, startingTech: [] },
    ...(arm.research ? {} : { knowledge: { conceptionBase: 0, trialChance: 0 } }),
    needs: { ...('hungerRate' in arm ? { hungerRate: arm.hungerRate } : {}), ...('thirstRate' in arm ? { thirstRate: arm.thirstRate } : {}) },
  });
  if (!sim.player) sim.headlessFocusBand ??= sim.livingPeople()[0]?.bandId ?? null;
  const initial = sim.livingPeople();
  const founderIds = new Set(initial.map(p => p.id));
  const initialTechs = new Set(initial.flatMap(p => [...p.knownTech]));
  const everTechs = new Set(initialTechs);
  const knownIds = new Set(founderIds);
  const deadIds = new Set<number>();
  const seasonRows: { season: string; startStep: number; startAlive: number; endStep: number; endAlive: number; low: number;
    births: number; deaths: Counts; observations: Counts; chosen: Counts; chosenWithFoodOption: Counts }[] = [];
  const daily: unknown[] = [];
  const census = () => {
    const people = sim.livingPeople();
    const stores = sim.buildings.filter(b => b.complete && !b.ruined);
    return { day: sim.time.day, tick: sim.time.tick, season: sim.time.season, alive: people.length,
      adults: people.filter(p => !p.isChild).length,
      bands: Object.fromEntries([...new Set(people.map(p=>p.bandId))].map(id=>[id,people.filter(p=>p.bandId===id).length])),
      hungerMean: people.length ? people.reduce((n,p)=>n+p.needs.hunger,0)/people.length : null,
      hungerCritical: people.filter(p=>p.needs.hunger>=sim.config.needs.criticalThreshold).length,
      thirstMean: people.length ? people.reduce((n,p)=>n+p.needs.thirst,0)/people.length : null,
      thirstCritical: people.filter(p=>p.needs.thirst>=sim.config.needs.criticalThreshold).length,
      stockEnergy: stores.reduce((n,b)=>n+energy(b.store.entries()),0),
      carriedEnergy: people.reduce((n,p)=>n+energy(p.inventory.entries()),0),
      rawNodeEnergy: sim.nodes.reduce((n,node)=>n+foodEnergy(node.itemId,node.amount),0),
      fruitEnergy: sim.trees.reduce((n,t)=>n+(t.standing?foodEnergy(t.def.fruitItem??'',t.fruit):0),0),
      wildPrey: sim.animals.filter(a=>a.alive&&['deer','boar','hare'].includes(a.species)).length,
      preyPotentialMeat: sim.animals.filter(a=>a.alive&&['deer','boar','hare'].includes(a.species)).reduce((n,a)=>n+a.def.meat,0),
      finishedRoofPlaces: stores.reduce((n,b)=>n+((b.def.shelter>0)?(b.def.places??0):0),0),
    };
  };
  const initialCensus=census(); daily.push(initialCensus);
  const startSeason = (step:number,alive:number) => ({season:sim.time.season,startStep:step,startAlive:alive,endStep:step,endAlive:alive,low:alive,
    births:0,deaths:{} as Counts,observations:{} as Counts,chosen:{} as Counts,chosenWithFoodOption:{} as Counts});
  let row=startSeason(0,initial.length);seasonRows.push(row);
  let currentThink: Person|null=null;
  let observedFoodScore=false;
  const score=Brain.prototype.score, think=Brain.prototype.think;
  Brain.prototype.score=function(person:Person,ctx:BrainContext){
    const result=score.call(this,person,ctx);
    if(person!==currentThink)return result;
    const c=row.observations;
    increment(c,'hungryDecisions');
    if(person.isChild)increment(c,'childHungryDecisions');else increment(c,'adultHungryDecisions');
    if(person.needs.hunger>=sim.config.needs.criticalThreshold)increment(c,'criticalHungryDecisions');
    const carried=person.inventory.entries().some(([id,n])=>n>0&&(ITEMS[id]?.nutrition??0)>0&&!knowsPoisonous(person,id));
    const eat=result.scores.some(s=>s.id==='eat');
    const hasLarder=result.found.larderTarget!==null;
    const hasTake=result.scores.some(s=>s.id==='take');
    const hasSource=!!(result.found.foodToEat||result.found.foodNode||result.found.fruitTree||result.found.larderTarget||result.found.quarry||
      (result.found.pickupPile&&result.found.pickupItem&&(ITEMS[result.found.pickupItem]?.nutrition??0)>0));
    observedFoodScore=result.scores.some(s=>foodVerbs.has(s.id));
    if(carried)increment(c,'withUsableCarriedFood');
    if(carried&&!eat)increment(c,'carriedFoodNoEatScore');
    if(hasLarder)increment(c,'withLarderTarget');
    if(hasLarder&&!hasTake)increment(c,'larderNoTakeScore');
    if(hasSource)increment(c,'withFoodTarget');else increment(c,'noFoodTarget');
    if(observedFoodScore)increment(c,'withFoodActionScore');else increment(c,'noFoodActionScore');
    if(Math.max(person.needs.thirst,person.needs.cold,person.needs.fatigue)>person.needs.hunger)increment(c,'otherPhysicalNeedHigher');
    return result;
  };
  Brain.prototype.think=function(person:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
    const watch=!allowed&&!person.isPlayer&&person.needs.hunger>=sim.config.needs.workLimits.hunger;
    if(!watch)return think.call(this,person,ctx,allowed);
    currentThink=person;observedFoodScore=false;
    try{
      const chosen=think.call(this,person,ctx,allowed);
      increment(row.chosen,chosen??'none');
      if(observedFoodScore)increment(row.chosenWithFoodOption,chosen??'none');
      return chosen;
    }finally{currentThink=null;}
  };
  let alive=initial.length,peak=alive;
  const totalSteps=sim.config.time.ticksPerDay*sim.config.time.daysPerSeason*8;
  try {
    for(let step=1;step<=totalSteps;step++){
      sim.step();
      if(sim.time.season!==row.season){row=startSeason(step-1,alive);seasonRows.push(row);}
      const people=[...sim.peopleById.values()];
      alive=0;
      for(const p of people){
        if(!knownIds.has(p.id)){knownIds.add(p.id);row.births++;}
        if(!p.alive&&!deadIds.has(p.id)){deadIds.add(p.id);increment(row.deaths,p.causeOfDeath??'unknown');}
        if(p.alive)alive++;
      }
      peak=Math.max(peak,alive);row.endStep=step;row.endAlive=alive;row.low=Math.min(row.low,alive);
      if(step%sim.config.time.ticksPerDay===0||step===totalSteps){
        daily.push(census());
        for(const p of people)for(const tech of p.knownTech)everTechs.add(tech);
      }
    }
  }finally{Brain.prototype.score=score;Brain.prototype.think=think;}
  const techAdded=[...everTechs].filter(id=>!initialTechs.has(id)).sort();
  const report={seed,arm,actualFounders:initial.length,founderAdults:initialCensus.adults,
    effectiveNeeds:{ hungerRate:sim.config.needs.hungerRate,thirstRate:sim.config.needs.thirstRate,criticalThreshold:sim.config.needs.criticalThreshold,criticalDamage:sim.config.needs.criticalDamage },
    initialTechs:[...initialTechs].sort(),techAdded,researchIsolationOK:arm.research||techAdded.length===0,
    finalAlive:alive,peak,extinct:alive===0,collapsed:peak>0&&alive/peak<0.25,
    finalViableBands:new Set(sim.livingPeople().filter(p=>p.sex==='female'&&!p.isChild&&p.years<45&&
      sim.livingPeople().some(q=>q.bandId===p.bandId&&q.sex==='male'&&!q.isChild)).map(p=>p.bandId)).size,
    initialCensus,seasonRows,daily,telemetry:Object.fromEntries(Object.entries(telemetry.snapshot()).filter(([k])=>/food|starv|hunger|thirst|drink|water|diet|withdraw|stored|concep|birth|hunt|fish|poison|exposure|hands_full|death|idea|tech/.test(k)))};
  reports.push(report);
  writeFileSync('winter-pilot.json',JSON.stringify({seed,complete:reports.length===arms.length,reports},null,2));
  console.log('WINTER_PILOT '+JSON.stringify({...report,daily:undefined,telemetry:undefined}));
}
