import { describe, expect, it, vi } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { Brain } from '../ai/Brain.ts';
import { applyHouseWalls, houseInteriorContains } from '../world/HouseInterior.ts';
import { BUILDINGS } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { evaluateWaterArrival } from '../core/WaterPolicy.ts';

function moveTo(sim: Simulation, person: Person, x: number, y: number): void {
  sim.peopleHash.remove(person);
  person.x=x; person.y=y; person.targetX=x; person.targetY=y;
  sim.peopleHash.insert(person);
}

function shelteredWaterFixture(activeWell: boolean) {
  const sim = new Simulation({
    seed: 'house-lifecycle',
    world: { width: 64, height: 64, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 6, startingTech: ['well'] },
    time: { startDay: 35 },
  });
  const actor = sim.livingPeople().find(p => !p.isChild && !p.isPlayer)!;
  // Scenario founders know wells, but the world placement index refreshes on a later tick.
  sim.knownTech.add('well');
  const hutDef = BUILDINGS.mud_hut!, wellDef = BUILDINGS.well!;
  for (let y = 4; y < sim.world.height - 8; y++) for (let x = 4; x < sim.world.width - 8; x++) {
    if (!sim.canPlace(hutDef, x, y)) continue;
    const inside = { x: x + 2.5, y: y + 2.5 };
    const nearby = [
      { x: x + hutDef.width, y: y + 2 },
      { x: x + 2, y: y + hutDef.height },
    ];
    // Reject a geometry with natural drinking water: it would make the
    // incomplete-well negative case indistinguishable from the positive.
    if (evaluateWaterArrival('fresh', inside.x, inside.y, sim.world, []).source !== null) continue;
    const spot = nearby.find(at => sim.canPlace(wellDef, at.x, at.y) &&
      sim.world.isWalkable(at.x + 0.5, at.y + 0.5) &&
      evaluateWaterArrival('fresh', at.x + 0.5, at.y + 0.5, sim.world, []).source === null);
    if (!spot) continue;
    const hut = sim.place('mud_hut', x, y, actor.bandId)!;
    const well = sim.place('well', spot.x, spot.y, actor.bandId);
    if (!well) throw new Error('Fixture well placement was refused');
    for (const [id, n] of Object.entries(hut.def.materials)) hut.delivered.add(id, n);
    expect(hut.addWork(hut.def.workTicks)).toBe(true);
    if (activeWell) {
      for (const [id, n] of Object.entries(well.def.materials)) well.delivered.add(id, n);
      expect(well.addWork(well.def.workTicks)).toBe(true);
    }
    const band = sim.bands.find(b => b.id === actor.bandId)!;
    applyHouseWalls(sim.world, hut, band, sim.peopleHash, true);
    expect(well.contains(inside.x, inside.y, 2)).toBe(true);
    return { sim, actor, hut, well, inside, outside: { x: spot.x + 0.5, y: spot.y + 0.5 } };
  }
  throw new Error('No dry geometry with a room tile within reach of an adjacent well');
}


type DrinkExecutor = {doDrink(person: Person,ctx: ActionContext): void};

function observeWater(actor: Person) {
  const proto = ActionSystem.prototype as unknown as DrinkExecutor;
  const original=proto.doDrink;
  const events: {x:number,y:number,source:string|null,relief:number}[]=[];
  const spy=vi.spyOn(proto,'doDrink').mockImplementation(function(this:DrinkExecutor,p,ctx){
    const before=p.needs.thirst;
    original.call(this,p,ctx);
    if(p===actor&&p.needs.thirst<before)events.push({x:p.x,y:p.y,
      source:evaluateWaterArrival('fresh',p.x,p.y,ctx.world,ctx.buildingsById.values()).source,
      relief:before-p.needs.thirst});
  });
  return {events,restore:()=>spy.mockRestore()};
}

describe('#245 independent current-well position contract',()=>{
  it.each([true,false])('selected known operational well, indoor=%s', indoor=>{
    const {sim,actor,hut,well,inside,outside}=shelteredWaterFixture(true);
    const start=indoor?inside:outside;
    moveTo(sim,actor,start.x,start.y);
    actor.action='idle';actor.actionTimer=0;actor.order=null;
    actor.needs.thirst=70;actor.needs.hunger=actor.needs.fatigue=5;
    expect(evaluateWaterArrival('fresh',actor.x,actor.y,sim.world,[well]).source).toBe('well');
    const brain=(sim as unknown as {brain:Brain}).brain;
    const think=brain.think.bind(brain);
    let aimed:{x:number|null,y:number|null}|null=null;
    const spy=vi.spyOn(brain,'think').mockImplementation((p,ctx,allowed)=>{
      if(p!==actor)return think(p,ctx,allowed);
      const choice=think(p,ctx,new Set(['drink']));
      if(choice==='drink'&&aimed===null)aimed={x:p.targetX,y:p.targetY};
      return choice;
    });
    const trace=observeWater(actor);
    try {
      for(let tick=0;tick<60&&!trace.events.length;tick++)sim.step();
      expect(trace.events.length).toBeGreaterThan(0);
      const event=trace.events[0]!;
      expect(event.source).toBe('well');
      expect(event.relief).toBeCloseTo(6);
      expect(aimed).toEqual(indoor?start:{x:well.centerX,y:well.centerY});
      expect(houseInteriorContains(hut,event.x,event.y)).toBe(indoor);
    }finally{trace.restore();spy.mockRestore();}
  });
  it('physical ordered drinking and thermal protection are compatible',()=>{
    function ordered(indoor:boolean){
      const {sim,actor,hut,well,inside,outside}=shelteredWaterFixture(true);
      const start=indoor?inside:outside;
      moveTo(sim,actor,start.x,start.y);
      actor.needs.cold=60;actor.needs.thirst=70;
      actor.needs.hunger=actor.needs.fatigue=5;
      expect(sim.order(actor,'drink',{})).toBe(true);
      const trace=observeWater(actor);
      try {
        sim.step();
        expect(trace.events.length).toBe(1);
        expect(trace.events[0]!.source).toBe('well');
        expect(trace.events[0]!.relief).toBeCloseTo(6);
        expect(houseInteriorContains(hut,actor.x,actor.y)).toBe(indoor);
        return actor.needs.cold;
      }finally{trace.restore();}
    }
    const indoorCold=ordered(true),outdoorCold=ordered(false);
    expect(indoorCold).toBeLessThan(outdoorCold);
  });
  it('an unfinished well cannot provide physical water even under a roof',()=>{
    const {sim,actor,well,inside}=shelteredWaterFixture(false);
    moveTo(sim,actor,inside.x,inside.y);
    actor.needs.thirst=70;actor.needs.hunger=actor.needs.fatigue=5;
    expect(evaluateWaterArrival('fresh',actor.x,actor.y,sim.world,[well]).source).toBeNull();
    expect(sim.order(actor,'drink',{})).toBe(true);
    const trace=observeWater(actor);
    try{sim.step();expect(trace.events).toHaveLength(0);expect(actor.needs.thirst).toBeGreaterThanOrEqual(70);}
    finally{trace.restore();}
  });
});
