import { describe, expect, it, vi } from 'vitest';
import { consumeFood, consumeFoodAtSource } from '../core/Macros.ts';
import { attachPhysicalTrace, physicalTraceFor } from '../core/PhysicalTrace.ts';
import { makeConfig } from '../core/Config.ts';
import { RNG } from '../core/RNG.ts';
import { Person } from '../entities/Person.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { ResourceNode } from '../entities/ResourceNode.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { fromPersonRecord, toPersonRecord } from '../persistence/EntityRecords.ts';

function eater(name = 'Eater') {
  const p = new Person(name, 10, 10, 1, new RNG(name), 40);
  for (const [id,count] of p.inventory.entries()) p.inventory.remove(id,count);
  p.age=25*p.daysPerYear;
  p.needs.hunger=80; p.needs.thirst=20;
  return p;
}

describe('M16 #76: debit-proportional food intake',()=>{
  it('a quarter apple gives a quarter of the nutrition, water and macros',()=>{
    const p=eater();
    p.inventory.add('apple',0.25);
    expect(consumeFood(p,'apple')).toBe(true);
    expect(p.inventory.count('apple')).toBe(0);
    expect(p.needs.hunger).toBe(76);
    expect(p.needs.thirst).toBe(18.5);
    expect(p.macroIntakeToday.fat).toBeCloseTo(0.12);
    expect(p.macroIntakeToday.protein).toBeCloseTo(0.08);
    expect(p.macroIntakeToday.carb).toBeCloseTo(3.8);
    expect(p.eatenToday.get('apple')).toBe(0.25);
    expect(p.beliefs.get('eat:apple')?.value).toBe(16);
  });
  it('a fractional milk ration preserves the world-specific water rule',()=>{
    for(const continental of [false,true]) {
      const p=eater();
      p.inventory.add('milk',0.25);
      expect(consumeFood(p,'milk',0,true,undefined,continental)).toBe(true);
      expect(p.needs.hunger).toBe(75);
      expect(p.needs.thirst).toBe(continental?18.75:20);
      expect(p.eatenToday.get('milk')).toBe(0.25);
    }
  });
  it('an explicit source portion nourishes only what was already debited',()=>{
    const p=eater();
    expect(consumeFoodAtSource(p,'berries',0,true,undefined,false,0.5)).toBe(true);
    expect(p.inventory.count('berries')).toBe(0);
    expect(p.needs.hunger).toBe(73);
    expect(p.needs.thirst).toBe(18);
    expect(p.eatenToday.get('berries')).toBe(0.5);
  });
  it('does not nourish or draw RNG for a zero or invalid portion',()=>{
    const p=eater(), rng=new RNG('no-meal'), before=rng.snapshot();
    expect(consumeFood(p,'meat',0,true,rng)).toBe(false);
    for(const q of [0,-1,NaN,Infinity,1.1])
      expect(consumeFoodAtSource(p,'meat',0,true,rng,false,q)).toBe(false);
    expect(p.needs.hunger).toBe(80);
    expect(p.needs.thirst).toBe(20);
    expect(p.eatenToday.size).toBe(0);
    expect(p.macroIntakeToday).toEqual({fat:0,protein:0,carb:0});
    expect(rng.snapshot()).toEqual(before);
  });
  it('keeps complete meals and the historical single risk draw per event',()=>{
    const a=eater('Same'),b=eater('Same');
    const rngA=new RNG('same-risk'),rngB=new RNG('same-risk');
    a.inventory.add('meat',1);
    expect(consumeFood(a,'meat',1,true,rngA)).toBe(true);
    expect(consumeFoodAtSource(b,'meat',1,true,rngB,false,1)).toBe(true);
    expect(b.needs).toEqual(a.needs);
    expect(b.conditions).toEqual(a.conditions);
    expect(b.macroIntakeToday).toEqual(a.macroIntakeToday);
    expect(b.eatenToday).toEqual(a.eatenToday);
    expect(rngB.snapshot()).toEqual(rngA.snapshot());

    const p=eater(), safeRoll=vi.fn(()=>0.99);
    p.inventory.add('meat',0.25);
    expect(consumeFood(p,'meat',1,true,{next:safeRoll} as unknown as RNG)).toBe(true);
    expect(safeRoll).toHaveBeenCalledTimes(1);
    expect(p.needs.hunger).toBe(72.5);
  });
  it('an illness restores only the nutrition of the actual portion',()=>{
    const p=eater();
    p.inventory.add('meat',0.25);
    expect(consumeFood(p,'meat',1,true,{next:()=>0} as RNG)).toBe(true);
    expect(p.conditions.some(c=>c.kind==='poisoning')).toBe(true);
    expect(p.needs.hunger).toBe(80);
    expect(p.eatenToday.get('meat')).toBe(0.25);
  });
  it('keeps the fractional ledger through a person-record roundtrip',()=>{
    const p=eater();
    p.inventory.add('apple',0.75);
    expect(consumeFood(p,'apple')).toBe(true);
    const restored=fromPersonRecord(JSON.parse(JSON.stringify(toPersonRecord(p,0))));
    expect(restored.eatenToday.get('apple')).toBe(0.75);
    expect(restored.macroIntakeToday).toEqual(p.macroIntakeToday);
    expect(restored.needs).toEqual(p.needs);
  });
});

type Actions = {
  doHarvest(p:Person,c:ActionContext):void;
  doGive(p:Person,c:ActionContext):void;
  doFeast(p:Person,c:ActionContext):void;
  travel(...args:unknown[]):boolean;
  prepareTool(...args:unknown[]):boolean;
  interruption(...args:unknown[]):string|null;
};
function actions():Actions {
  // Isolate completed work at its destination. Keep the actual harvest,
  // giving and feast implementations; only route/tool/interrupt gates are
  // stubbed to avoid testing unrelated world movement here.
  const a=new ActionSystem() as unknown as Actions;
  vi.spyOn(a,'travel').mockReturnValue(true);
  vi.spyOn(a,'prepareTool').mockReturnValue(false);
  vi.spyOn(a,'interruption').mockReturnValue(null);
  return a;
}
function context(p:Person, others:Person[]=[], buildings:Building[]=[], nodes:ResourceNode[]=[]) {
  const config=makeConfig();
  const people=[p,...others];
  return {carry:config.carry,childhood:config.childhood,motivation:config.motivation,
    sightRadius:config.sightRadius,world:{},tick:1,day:0,
    peopleById:new Map(people.map(p=>[p.id,p])),
    peopleHash:{queryRadius:()=>people},nodesById:new Map(nodes.map(n=>[n.id,n])),
    buildingsById:new Map(buildings.map(b=>[b.id,b])),householdsById:new Map(),
    chiefByBand:new Map(),territoryOwnerAt:()=>null,onStopped:vi.fn(),
    relationships:{},social:{emit:vi.fn()}
  } as unknown as ActionContext;
}

describe('M16 #76: actual debit at food sources and transfers',()=>{
  it('does not eat beyond a fractional harvest request',()=>{
    const p=eater(),node=new ResourceNode('berries',10,10,new RNG('berries'));
    node.amount=5;
    p.action='forage'; p.order='forage'; p.actionTimer=1;
    p.targetNodeId=node.id; p.targetItemId='berries'; p.targetItemCount=0.25;
    const c=context(p,[],[],[node]);
    p.needs.hunger=Math.max(80,c.carry.eatAtSourceAt);
    const before=p.needs.hunger;
    actions().doHarvest(p,c);
    expect(node.amount).toBe(4.75);
    expect(p.inventory.count('berries')).toBe(0);
    expect(p.needs.hunger).toBeCloseTo(before-3.5);
    expect(p.eatenToday.get('berries')).toBe(0.25);
  });
  it('does not round up the last quarter ration fed to a child',()=>{
    const p=eater('Parent'),child=eater('Child');
    child.age=3*child.daysPerYear; child.needs.hunger=60;
    p.childIds=[child.id]; child.motherId=p.id;
    p.inventory.add('apple',0.25);
    p.action='give';p.targetPersonId=child.id;p.actionTimer=1;
    actions().doGive(p,context(p,[child]));
    expect(p.inventory.count('apple')).toBe(0);
    expect(child.inventory.count('apple')).toBe(0);
    expect(child.needs.hunger).toBe(56);
    expect(child.needs.thirst).toBe(18.5);
    expect(child.eatenToday.get('apple')).toBe(0.25);
  });
  it('serves a real remaining quarter of a dish at a feast',()=>{
    const p=eater('Host'), guest=eater('Guest');
    p.knownTech.add('brewing');
    const store=new Building(BUILDINGS.storage_pit!,10,10,p.bandId);
    store.complete=true;store.durability=store.def.workTicks;
    p.x=guest.x=store.centerX;p.y=guest.y=store.centerY;
    store.store.add('apple',0.25);
    p.action='feast';p.targetBuildingId=store.id;p.actionTimer=7;p.feastServed=[];
    actions().doFeast(p,context(p,[guest],[store]));
    expect(store.store.count('apple')).toBe(0);
    expect(guest.needs.hunger).toBe(76);
    expect(guest.needs.thirst).toBe(18.5);
    expect(guest.eatenToday.get('apple')).toBe(0.25);
    expect(p.feastServed).toEqual([guest.id]);
  });
});


describe('M16 #170 OBS-1b: actual physical effect boundaries', () => {
  it('records exact debited portions and immediate post-illness effects, never an empty meal', () => {
    const p = eater(), trace = attachPhysicalTrace(p);
    try {
      expect(consumeFood(p, 'apple', 5)).toBe(false);
      expect(trace.recorder.drain().effects).toEqual([]);
      expect(trace.recorder.drainGates().gateChecks).toEqual([expect.objectContaining({
        scope:'meal_transaction',status:'physically_impossible',reason:'no_food',acceptedAmount:0})]);
      p.inventory.add('apple', 0.25);
      expect(consumeFood(p, 'apple', 6)).toBe(true);
      expect(trace.recorder.drainGates().gateChecks).toEqual([expect.objectContaining({
        scope:'meal_transaction',status:'admissible',reason:null,acceptedAmount:0.25,requestedPortion:1})]);
      expect(trace.recorder.drain().effects).toEqual([expect.objectContaining({
        kind: 'meal', tick: 6, actorId: p.id, subjectId: p.id, source: 'pack',
        amount: 0.25, item: 'apple', before: {hunger:80,thirst:20}, after:{hunger:76,thirst:18.5},
        outcome: 'no_modelled_risk', nominalNutrition:4, nominalHydration:1.5,
      })]);
      p.inventory.add('meat', 0.25);
      expect(consumeFood(p, 'meat', 7, true, { next:()=>0 } as RNG)).toBe(true);
      const event = trace.recorder.drain().effects[0];
      expect(event).toMatchObject({kind:'meal', amount:0.25, outcome:'poisoning_event',
        before:{hunger:76,thirst:18.5},after:{hunger:76,thirst:p.needs.thirst}});
      expect(p.needs.thirst).toBeGreaterThan(18.5);
    } finally { trace.detach(); }
    expect(physicalTraceFor(p)).toBeUndefined();
  });

  it('witnesses a fractional direct meal for its actual recipient and provider, not a pack transfer', () => {
    const p=eater('Parent'), child=eater('Child');
    child.age=3*child.daysPerYear; child.needs.hunger=60;
    p.childIds=[child.id]; child.motherId=p.id;
    p.inventory.add('apple',0.25); p.action='give'; p.targetPersonId=child.id; p.actionTimer=1;
    const donor=attachPhysicalTrace(p), recipient=attachPhysicalTrace(child);
    try {
      actions().doGive(p,context(p,[child]));
      const a=donor.recorder.drain().effects,b=recipient.recorder.drain().effects;
      expect(a).toEqual(b);
      expect(a).toEqual([expect.objectContaining({kind:'meal',actorId:p.id,subjectId:child.id,
        providerAction:'give',source:'predebited',amount:0.25,
        before:{hunger:60,thirst:20},after:{hunger:56,thirst:18.5}})]);
      expect(p.inventory.count('apple')).toBe(0);
      expect(child.inventory.count('apple')).toBe(0);
      expect(p.needs.hunger).toBe(80);
    } finally { donor.detach(); recipient.detach(); }
  });

  it('distinguishes fresh relief, harmful salt intake and no-water refusal at the executor', () => {
    const p=eater(), c=context(p);
    const a=actions() as unknown as {
      doDrink(p:Person,c:ActionContext):void;
    };
    // Keep the actual V1b physical arrival gate; only the scene's water tiles
    // are controlled. The old private reach helpers no longer exist.
    const fresh=vi.fn(()=>true), salt=vi.fn(()=>false);
    c.world={isDrinkingWater:fresh,isSaltWater:salt} as unknown as ActionContext['world'];
    const trace=attachPhysicalTrace(p);
    try {
      p.action='drink'; p.needs.thirst=20;
      a.doDrink(p,c);
      expect(trace.recorder.drainGates().gateChecks).toEqual([expect.objectContaining({
        scope:'arrival',status:'admissible',source:'shore',request:'fresh'})]);
      expect(trace.recorder.drain().effects).toEqual([expect.objectContaining({
        kind:'water',source:'fresh',thirstBefore:20,thirstAfter:14,healthBefore:p.health,healthAfter:p.health})]);
      const health=p.health;
      p.action='drink';p.saltDrinkTarget=true;salt.mockReturnValue(true);
      a.doDrink(p,c);
      expect(trace.recorder.drainGates().gateChecks).toEqual([expect.objectContaining({
        scope:'arrival',status:'risky',source:'salt',request:'salt'})]);
      expect(trace.recorder.drain().effects).toEqual([expect.objectContaining({
        kind:'water',source:'salt',thirstBefore:14,thirstAfter:18,healthBefore:health,healthAfter:health-1})]);
      p.action='drink';p.saltDrinkTarget=false;fresh.mockReturnValue(false);salt.mockReturnValue(false);
      a.doDrink(p,c);
      expect(trace.recorder.drain().effects).toEqual([]);
      expect(c.onStopped).toHaveBeenLastCalledWith(p,'drink','no_water');
      expect(trace.recorder.drainGates().gateChecks).toEqual([expect.objectContaining({
        scope:'arrival',status:'physically_impossible',reason:'no_water',source:null})]);
    } finally { trace.detach(); }
  });

  it('observes fatigue recovery only after the actual rest/sleep gates admit it', () => {
    const p=eater(),c=context(p);
    const a=actions() as unknown as {
      doRest(p:Person,c:ActionContext):void; doSleep(p:Person,c:ActionContext):void;
      wakeReason(...args:unknown[]):string|null;
    };
    const wake=vi.spyOn(a,'wakeReason').mockReturnValue(null);
    const trace=attachPhysicalTrace(p);
    try {
      p.action='rest';p.needs.fatigue=50;
      a.doRest(p,c);
      const rested=p.needs.fatigue;
      expect(trace.recorder.drain().effects).toEqual([expect.objectContaining({
        kind:'fatigue_recovery',action:'rest',fatigueBefore:50,fatigueAfter:rested})]);
      expect(rested).toBeCloseTo(49.65);
      p.action='sleep';
      a.doSleep(p,c);
      expect(p.needs.fatigue).toBeLessThan(rested);
      expect(trace.recorder.drain().effects).toEqual([expect.objectContaining({
        kind:'fatigue_recovery',action:'sleep',fatigueBefore:rested,fatigueAfter:p.needs.fatigue})]);
      p.action='sleep';wake.mockReturnValue('thirsty');
      a.doSleep(p,c);
      expect(trace.recorder.drain().effects).toEqual([]);
      expect(c.onStopped).toHaveBeenLastCalledWith(p,'sleep','thirsty');
    } finally { trace.detach(); }
  });

  it('bounds physical records and exposes drops rather than inventing a zero-effect interval', () => {
    const p=eater(), trace=attachPhysicalTrace(p);
    try {
      for(let i=0;i<513;i++) expect(consumeFoodAtSource(p,'apple',i,true,undefined,false,0.25,p)).toBe(true);
      const report=trace.recorder.drain();
      expect(report.effects).toHaveLength(512);
      expect(report.droppedEffects).toBe(1);
      const gates=trace.recorder.drainGates();
      expect(gates.gateChecks).toHaveLength(512);
      expect(gates.droppedGates).toBe(1);
      expect(trace.recorder.drainGates()).toEqual({gateChecks:[],droppedGates:0});
      expect(trace.recorder.drain()).toEqual({effects:[],droppedEffects:0});
    } finally { trace.detach(); }
  });
});

describe('#234 V1c: actual continuation gate order', () => {
  it('records a body refusal only after the interruption gate clears, without recovery', () => {
    const p=eater(), c=context(p), a=actions();
    c.needs=makeConfig().needs; c.dayFraction=0.5; c.isNight=false;
    const executor=a as unknown as {doRest(p:Person,c:ActionContext):void};
    const trace=attachPhysicalTrace(p);
    try {
      p.action='rest'; p.order=null; p.needs.hunger=60; p.needs.thirst=60; p.needs.fatigue=50;
      executor.doRest(p,c);
      expect(trace.recorder.drainGates().gateChecks).toEqual([
        expect.objectContaining({scope:'interruption',status:'admissible',reason:null}),
        expect.objectContaining({scope:'body',status:'rule_refused',reason:'thirsty',stopReason:'thirsty'}),
      ]);
      expect(trace.recorder.drain().effects).toEqual([]);
      expect(p.needs.fatigue).toBe(50);
      p.action='rest'; p.order=null;
      vi.mocked(a.interruption).mockReturnValue('baby_crying');
      executor.doRest(p,c);
      expect(trace.recorder.drainGates().gateChecks).toEqual([
        expect.objectContaining({scope:'interruption',status:'rule_refused',reason:'baby_crying'}),
      ]);
      expect(trace.recorder.drain().effects).toEqual([]);
    } finally { trace.detach(); }
  });

  it('records the ordered-rest exception without pretending a meal or recovery occurred', () => {
    const p=eater(), c=context(p), a=actions();
    c.needs=makeConfig().needs; c.dayFraction=0.5; c.isNight=false;
    const executor=a as unknown as {doRest(p:Person,c:ActionContext):void};
    const trace=attachPhysicalTrace(p);
    try {
      p.action='rest'; p.order='rest'; p.needs.hunger=p.needs.thirst=p.needs.fatigue=0;
      executor.doRest(p,c);
      const gates=trace.recorder.drainGates().gateChecks;
      expect(gates).toHaveLength(2);
      expect(gates[1]).toMatchObject({scope:'body',status:'admissible',reason:'rested',stopReason:null,order:'rest'});
      expect(trace.recorder.drain().effects).toEqual([expect.objectContaining({
        kind:'fatigue_recovery',fatigueBefore:0,fatigueAfter:0})]);
    } finally { trace.detach(); }
  });
});
