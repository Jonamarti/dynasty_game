/** #58 read-only mortality pilot. Do not merge this experimental branch. */
import { writeFileSync } from 'node:fs';
import { ActionSystem } from '../src/sim/systems/ActionSystem.ts';
import { DecisionCycleWatch } from './m16-decision-cycles.ts';
import { Brain, type BrainContext } from '../src/sim/ai/Brain.ts';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { knowsPoisonous } from '../src/sim/core/Macros.ts';
import { ITEMS } from '../src/sim/entities/Item.ts';
import { Person } from '../src/sim/entities/Person.ts';
import { isUnderRoof } from '../src/sim/systems/LifeSystem.ts';
import { toCheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';
import { checkpointFingerprint } from './checkpoint-fingerprint.ts';
import { SCENARIOS } from './simcheck.ts';

const mode = process.env.MORTALITY_MODE ?? 'pilot';
const scenarioName = process.env.MORTALITY_SCENARIO ?? 'band';
const scenario = SCENARIOS[scenarioName];
if (!scenario || scenario.world) throw new Error('Unsupported scenario: ' + scenarioName);
const output = process.env.MORTALITY_OUTPUT ?? 'mortality.json';
const controlSha = '3a078ff616db005a1353aebe5de203de8aa3527c';
type Counts = Record<string, number>;
function increment(c: Counts, k: string, n = 1): void { c[k] = (c[k] ?? 0) + n; }
function start(seed: string): Simulation {
  const config = { ...scenario.config, seed };
  const sim = scenario.create?.(config) ?? new Simulation(config);
  scenario.setup?.(sim);
  if (!sim.player) sim.headlessFocusBand ??= sim.livingPeople()[0]?.bandId ?? null;
  return sim;
}
const isFood = (id: string) => (ITEMS[id]?.nutrition ?? 0) > 0;
const ageGroup = (p: Person) => p.years < 1 ? 'infant_under_1' : p.isChild ? 'child' : p.isElder ? 'elder' : 'adult';
function scoreEvidence(p: Person, ctx: BrainContext, result: ReturnType<Brain['score']>) {
  const f = result.found;
  return {
    tick: ctx.time.tick, actionBefore: p.action,
    top: result.scores.slice(0, 8).map(s => ({ ...s })),
    foodAndWaterScores: result.scores.filter(s =>
      /eat|drink|forage|fish|hunt|pick|take|explore|ask_water|feed|rest|sleep|shelter/.test(s.id)).map(s=>({...s})),
    foodToEat: f.foodToEat,
    foodNode: f.foodNode ? { id: f.foodNode.id, kind: f.foodNode.kind, amount: f.foodNode.amount,
      x: f.foodNode.x, y: f.foodNode.y } : null,
    fruitTree: f.fruitTree?.id ?? null,
    quarry: f.quarry?.id ?? null, pickupPile: f.pickupPile?.id ?? null, pickupItem: f.pickupItem,
    water: f.water ? { ...f.water } : null, waterQuestionPeer: f.waterQuestionPeer?.id ?? null,
    explorePoint: f.explorePoint ? { ...f.explorePoint } : null,
    waterExplorePoint: f.waterExplorePoint ? { ...f.waterExplorePoint } : null,
    larder: f.larderTarget ? { id: f.larderTarget.id, x: f.larderTarget.centerX, y: f.larderTarget.centerY,
      complete: f.larderTarget.complete, ruined: f.larderTarget.ruined,
      food: f.larderTarget.store.entries().filter(([id,n])=>isFood(id)&&n>0).map(([id,n])=>({
        id, units:n, knownPoison:knowsPoisonous(p,id)
      })) } : null,
    shelter: f.shelter?.id ?? null, restShelter: f.restShelter?.id ?? null,
    restFurniture: f.restFurniture?.id ?? null
  };
}
type Decision = ReturnType<typeof scoreEvidence>;
function run(seed: string, steps: number, observe: boolean, guard: boolean) {
  telemetry.reset(); telemetry.enable();
  const sim = start(seed);
  const initialIds = new Set(sim.peopleById.keys());
  const initial = sim.livingPeople().length;
  const ticksPerDay = sim.config.time.ticksPerDay;
  const stride = Math.max(1, Math.floor(ticksPerDay / 12));
  const historyLimit = Math.ceil(3*ticksPerDay/stride) + 1;
  let peak=initial, minimum=initial, actorTicks=0;
  let adultsSleepingAtMidnight=0, adultsUnderRoofSleepingAtMidnight=0, adultMidnightSamples=0;
  const cycles = new DecisionCycleWatch(ticksPerDay);
  const decisions = new Map<number, Decision>();
  const stopSinceSample = new Map<number, Counts>();
  const stopTotal: Counts = {};
  const history = new Map<number, ReturnType<typeof sample>[]>();
  const deaths: { id:number; cause:string; tick:number; age:number; ageGroup:string; history:ReturnType<typeof sample>[]; terminal:ReturnType<typeof sample>; decisionWindows:ReturnType<DecisionCycleWatch['recentFor']> }[] = [];
  const daily: {tick:number; day:number; season:string; living:number; births:number; deaths:number; roofPlaces:number; completeRoofs:number; unfinishedSites:number; worldFood:number; storedFood:number}[] = [];
  function stocks(): Map<number, number> {
    const byBand = new Map<number, number>();
    for (const b of sim.buildings) {
      if (!b.complete || b.ruined || b.def.storage<=0) continue;
      const food = b.store.entries().reduce((s,[id,n])=>s+(isFood(id)&&n>0?n:0),0);
      byBand.set(b.ownerBandId, (byBand.get(b.ownerBandId)??0)+food);
    }
    return byBand;
  }
  function sample(p: Person, byBand: Map<number,number>) {
    const stock = byBand.get(p.bandId) ?? 0;
    const decision = decisions.get(p.id) ?? null;
    return { tick:sim.time.tick, x:p.x, y:p.y, band:p.bandId, age:p.years, ageGroup:ageGroup(p),
      action:p.action, actionTimer:p.actionTimer, health:p.health, needs:{...p.needs},
      carrying:p.carrying, capacity:p.carryCapacity, carriedBy:p.carriedBy,
      inventory:p.inventory.entries().map(([id,units])=>({id,units})),
      carriedFood:p.inventory.entries().filter(([id,n])=>isFood(id)&&n>0).map(([id,units])=>({id,units,knownPoison:knowsPoisonous(p,id)})),
      ownBandStoredFoodPhysical:stock, shelterArrivalId:p.shelterArrivalBuildingId,
      target:{ x:p.targetX,y:p.targetY,building:p.targetBuildingId,node:p.targetNodeId,animal:p.targetAnimalId,item:p.targetItemId },
      decision, stops:{...(stopSinceSample.get(p.id)??{})} };
  }
  const score = Brain.prototype.score;
  const die = Person.prototype.die;
  const think = Brain.prototype.think;
  const execute = ActionSystem.prototype.execute;
  const observed = sim as unknown as { noteStop(p:Person,action:string,reason:string):void };
  const noteStop = observed.noteStop;
  if (observe) {
    Brain.prototype.score = function(p,ctx) {
      const result = score.call(this,p,ctx);
      decisions.set(p.id,scoreEvidence(p,ctx,result));
      return result;
    };
    Brain.prototype.think = function(p,ctx,allowed) {
      const autonomous=!p.isPlayer && p.order===null && !allowed;
      const chosen=think.call(this,p,ctx,allowed);
      if(autonomous && chosen!==null) cycles.choice(p,ctx.time.tick,chosen);
      return chosen;
    };
    ActionSystem.prototype.execute = function(p,ctx) {
      if(!p.alive || p.isPlayer || p.order!==null) return execute.call(this,p,ctx);
      const before=cycles.beforeExecute(p,ctx.tick);
      execute.call(this,p,ctx);
      cycles.afterExecute(p,before);
    };
    observed.noteStop = function(p,action,reason) {
      if(!p.isPlayer&&p.order===null) cycles.stop(p,sim.time.tick,action,reason);
      const key=action+':'+reason;
      const c=stopSinceSample.get(p.id)??{};
      increment(c,key); stopSinceSample.set(p.id,c); increment(stopTotal,key);
      noteStop.call(this,p,action,reason);
    };
    Person.prototype.die = function(cause) {
      if (this.alive) {
        deaths.push({id:this.id,cause,tick:sim.time.tick,age:this.years,ageGroup:ageGroup(this),
          history:[...(history.get(this.id)??[])],terminal:sample(this,stocks()),decisionWindows:cycles.recentFor(this.id,sim.time.tick)});
      }
      die.call(this,cause);
      if (!this.alive) {
        history.delete(this.id); decisions.delete(this.id); stopSinceSample.delete(this.id);
      }
    };
  }
  function observeSamples(): void {
    const byBand=stocks();
    for (const p of sim.livingPeople()) {
      const list=history.get(p.id)??[];
      list.push(sample(p,byBand));
      if (list.length>historyLimit) list.shift();
      history.set(p.id,list); stopSinceSample.delete(p.id);
    }
  }
  try {
    if(observe) observeSamples();
    for (let i=0;i<steps;i++) {
      sim.step();
      const living=sim.livingPeople();
      actorTicks+=living.length;
      peak=Math.max(peak,living.length); minimum=Math.min(minimum,living.length);
      if (!observe) continue;
      if(sim.time.tick%stride===0) observeSamples();
      if(sim.time.tick%ticksPerDay===0) {
        const roofs=sim.buildings.filter(b=>b.complete&&!b.ruined&&(b.def.interior||b.def.roofed)&&(b.def.places??0)>0);
        for(const p of living) if(!p.isChild) {
          adultMidnightSamples++;
          if(p.action==='sleep') {
            adultsSleepingAtMidnight++;
            if(roofs.some(b=>isUnderRoof(b,p.x,p.y))) adultsUnderRoofSleepingAtMidnight++;
          }
        }
        const all=[...sim.peopleById.values()];
        daily.push({tick:sim.time.tick,day:sim.time.day,season:sim.time.season,living:living.length,
          births:all.filter(p=>!initialIds.has(p.id)).length,deaths:all.filter(p=>!p.alive).length,
          roofPlaces:roofs.reduce((s,b)=>s+(b.def.places??0),0),completeRoofs:roofs.length,
          unfinishedSites:sim.buildings.filter(b=>!b.complete&&!b.ruined).length,
          worldFood:sim.stats().foodInWorld,storedFood:[...stocks().values()].reduce((s,n)=>s+n,0)});
      }
      if(living.length===0) break;
    }
  } finally { Brain.prototype.score=score; Brain.prototype.think=think; ActionSystem.prototype.execute=execute; Person.prototype.die=die; observed.noteStop=noteStop; }
  const all=[...sim.peopleById.values()], final=sim.livingPeople().length;
  const byCause:Counts={}, byCauseAge:Counts={}, aliveAge:Counts={};
  for(const p of all) {
    if(p.alive) increment(aliveAge,ageGroup(p));
    else { increment(byCause,p.causeOfDeath??'unknown'); increment(byCauseAge,(p.causeOfDeath??'unknown')+':'+ageGroup(p)); }
  }
  const recordedIds=new Set(deaths.map(d=>d.id));
  const untraced=all.filter(p=>!p.alive&&!recordedIds.has(p.id)).map(p=>p.id);
  const decisionCycles=cycles.finishAll();
  const totals=telemetry.snapshot();
  const summary={scenario:scenarioName,seed,stepsRequested:steps,stepsActual:sim.time.tick,ticksPerDay,
    initial,peak,minimum,final,births:all.filter(p=>!initialIds.has(p.id)).length,
    totalDeaths:all.filter(p=>!p.alive).length,byCause,byCauseAge,aliveAge,extinct:final===0,
    actorDays:actorTicks/ticksPerDay,
    adultMidnightSamples,adultsSleepingAtMidnight,adultsUnderRoofSleepingAtMidnight,
    deathTraces:deaths.length,untraced,stopTotal,decisionCycles:decisionCycles.totals,
    alternatingPairs:decisionCycles.pairCounts,repeatedStopCounts:decisionCycles.repeatedStopCounts,
    mechanisms:Object.fromEntries(Object.entries(totals).filter(([k])=>/conception|death_|woke_|shelter|sleep|^ate_|^drink_|^withdrawn|food_exploration|remembered_empty|water_exploration|^interrupted_/.test(k)))};
  const fingerprint=guard?checkpointFingerprint(toCheckpointRecord(sim)):null;
  telemetry.disable();
  return {summary,daily,deaths,fingerprint,decisionCycles};
}
if(mode.startsWith('guard-')) {
  const r=run('2',3000,mode==='guard-observed',true);
  writeFileSync(output,JSON.stringify({fingerprint:r.fingerprint,summary:r.summary})+'\n');
  console.log('GUARD '+r.fingerprint);
} else {
  const seeds=[...new Set([String(scenario.config.seed??scenarioName),'alpha','beta'])];
  const rows=[];
  for(const seed of seeds) {
    const r=run(seed,scenario.steps,true,false);
    rows.push(r);
    console.log('MORTALITY_ROW '+JSON.stringify(r.summary));
    // Preserve completed seeds if a later one aborts.
    writeFileSync(output,JSON.stringify({controlSha,scenario:scenarioName,seeds,rows})+'\n');
  }
}
