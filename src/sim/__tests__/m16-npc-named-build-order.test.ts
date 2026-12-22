import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import { expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { Building } from '../entities/Building.ts';
import { ResourceNode } from '../entities/ResourceNode.ts';
import { RNG } from '../core/RNG.ts';
import { Person } from '../entities/Person.ts';
import { placeFixtureStation } from '../../../tools/territoryFixture.ts';

const SMALL = {
  seed: 'm16-work-on-fetches-materials',
  world: { width: 48, height: 48, berryBushes: 0, flintOutcrops: 0, deadwood: 0, gameHerds: 0 },
  population: { bands: 1, peoplePerBand: 6, startingTech: ['firemaking'] },
};

function resetGround(sim: Simulation): void {
  sim.nodes.splice(0);
  sim.nodesById.clear();
  sim.nodeHash.clear();
}

function addNode(sim: Simulation, kind: 'sticks' | 'flint', x: number, y: number): ResourceNode {
  const node = new ResourceNode(kind, x, y, new RNG(`m16-${kind}-${x}-${y}`), sim.ids);
  node.amount = 30;
  sim.nodes.push(node);
  sim.nodesById.set(node.id, node);
  sim.nodeHash.insert(node);
  return node;
}

function settle(person: Person): void {
  person.needs.hunger = 0;
  person.needs.thirst = 0;
  person.needs.cold = 0;
  person.needs.fatigue = 0;
  for (const [item, count] of person.inventory.entries()) person.inventory.remove(item, count);
}

function placeHearth(sim: Simulation, worker: Person): Building {
  for (const [dx, dy] of [[4, 4], [-4, 4], [4, -4], [-4, -4], [6, 0], [0, 6]]) {
    const x = Math.round(worker.x) + dx!, y = Math.round(worker.y) + dy!;
    const hearth = placeFixtureStation(sim, 'hearth', x, y, worker.bandId);
    if (hearth) return hearth;
  }
  throw new Error('Could not place a hearth near the worker');
}



function setup(mode: 'plain'|'competition'|'absent'){
 const sim=new Simulation(SMALL);
 for(let i=0;i<300;i++)sim.step();
 const leader=sim.possessFirst()!,worker=sim.livingPeople().find(p=>p.id!==leader.id&&!p.isChild)!;
 settle(worker);resetGround(sim);
 const named=placeHearth(sim,worker);
 let other: Building|null=null;
 if(mode==='competition'){
  for(const [x,y] of [[2,0],[0,2],[-2,0],[0,-2],[2,2]]){
   const tx=Math.round(worker.x)+x!,ty=Math.round(worker.y)+y!;
   if(!sim.world.sameRegion(worker.x,worker.y,tx,ty))continue;
   other=placeFixtureStation(sim,'hearth',tx,ty,worker.bandId);
   if(other)break;
  }
  expect(other).not.toBeNull();other!.backers.push(worker.id);
  expect(worker.distanceTo({x:other!.centerX,y:other!.centerY})).toBeLessThan(worker.distanceTo({x:named.centerX,y:named.centerY}));
 }
 if(mode!=='absent'){addNode(sim,'sticks',worker.x+1,worker.y);addNode(sim,'flint',worker.x+2,worker.y);}
 expect(sim.command(leader,worker,'build',{buildingId:9999})).toBe(false);
 expect(sim.command(leader,worker,'build',{buildingId:named.id})).toBe(true);
 expect(worker.targetBuildingId).toBe(named.id);
 for(const p of sim.livingPeople())if(p.id!==worker.id){sim.peopleHash.remove(p);p.alive=false;}
 return {sim,worker,named,other};
}
function ready(worker:Person){worker.needs.hunger=worker.needs.thirst=worker.needs.cold=worker.needs.fatigue=0;}
function untilGather(f:ReturnType<typeof setup>){
 for(let i=0;i<65 && f.worker.action!=='gather';i++){ready(f.worker);f.sim.step();}
 expect(f.worker.action).toBe('gather');expect(f.worker.targetBuildingId).toBe(f.named.id);
 expect(f.worker.order).toBe('build');
}
function untilDelivery(sim:Simulation,worker:Person,named:Building){
 for(let i=0;i<360 && named.delivered.total===0&&worker.order==='build';i++){ready(worker);sim.step();}
 expect(named.delivered.total).toBeGreaterThan(0);
 expect(worker.order).toBe('build');expect(worker.targetBuildingId).toBe(named.id);
 return {tick:sim.time.tick,held:worker.inventory.entries(),delivered:named.delivered.entries()};
}
it('without a visible source an accepted order terminates once with explicit refusal',()=>{
 const f=setup('absent');
 for(let i=0;i<65&&f.worker.order==='build';i++){ready(f.worker);f.sim.step();}
 expect(f.worker.order).toBeNull();expect(f.worker.resume).toBeNull();
 expect(f.named.delivered.total).toBe(0);
 expect(f.sim.interruptions.filter(x=>x.personId===f.worker.id&&x.reason==='site_material_unavailable')).toHaveLength(1);
});
it('the accepted order beats a closer same-band backed construction',()=>{
 const f=setup('competition');untilGather(f);untilDelivery(f.sim,f.worker,f.named);
 expect(f.other!.delivered.total).toBe(0);
});
it('a same-build reload while fetching preserves the exact first delivery',()=>{
 const f=setup('plain');untilGather(f);
 const s=Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(f.sim))));
 const worker=s.peopleById.get(f.worker.id)!,named=s.buildingsById.get(f.named.id)!;
 expect(worker.order).toBe('build');expect(worker.targetBuildingId).toBe(named.id);
 expect(untilDelivery(f.sim,f.worker,f.named)).toEqual(untilDelivery(s,worker,named));
});
it('thirst during a true NPC fetch retains the root build instruction across a checkpoint, then delivers',()=>{
 const f=setup('plain');untilGather(f);
 f.worker.needs.thirst=100;
 for(let i=0;i<45&&f.worker.order==='build';i++)f.sim.step();
 expect(f.sim.interruptions.some(x=>x.personId===f.worker.id&&x.reason==='thirsty')).toBe(true);
 expect(f.worker.order).toBeNull();expect(f.worker.resume).not.toBeNull();
 expect(f.worker.resume?.action).toBe('build');
 expect(f.worker.resume?.nodeId).toBeNull();
 expect(f.worker.resume?.buildingId).toBe(f.named.id);
 const s=Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(f.sim))));
 const worker=s.peopleById.get(f.worker.id)!,named=s.buildingsById.get(f.named.id)!;
 expect(worker.resume).toEqual(f.worker.resume);
 for(let i=0;i<80&&worker.order!=='build';i++){ready(worker);s.step();}
 expect(worker.order).toBe('build');expect(worker.targetBuildingId).toBe(named.id);
 untilDelivery(s,worker,named);
});

it('a chosen material node emptied before the first pull cannot fabricate a delivery',()=>{
 const f=setup('plain');untilGather(f);
 expect(f.worker.targetNodeId).not.toBeNull();
 const source=f.sim.nodesById.get(f.worker.targetNodeId!)!;
 const item=source.itemId,count=f.worker.inventory.count(item);
 source.amount=0;
 for(let i=0;i<80&&f.worker.order==='build';i++){ready(f.worker);f.sim.step();}
 expect(f.worker.order).toBeNull();
 expect(f.worker.inventory.count(item)).toBe(count);
 expect(f.named.delivered.total).toBe(0);
 expect(f.sim.interruptions.some(x=>x.personId===f.worker.id&&['node_gone','remembered_wrong'].includes(x.reason))).toBe(true);
});

function setAside(f:ReturnType<typeof setup>){
 untilGather(f);f.worker.needs.thirst=100;
 for(let i=0;i<45&&f.worker.order==='build';i++)f.sim.step();
 expect(f.worker.order).toBeNull();expect(f.worker.resume?.action).toBe('build');
}

it('an explicitly issued different gathering order invalidates the paused building order',()=>{
 const f=setup('plain');setAside(f);
 const node=f.sim.nodes.find(n=>n.kind==='flint')!;
 expect(f.sim.order(f.worker,'gather',{nodeId:node.id})).toBe(true);
 expect(f.worker.resume).toBeNull();
 expect(f.worker.targetBuildingId).toBeNull();
 expect(f.worker.targetNodeId).toBe(node.id);
});

it('an expired interrupted order does not reissue once comfortable',()=>{
 const f=setup('plain');setAside(f);
 const expiry=f.worker.resume!.expiresAt;
 f.sim.time.tick=expiry+1;
 // Stage a free executor boundary; do not model hours of actual thirst here.
 f.worker.actionTimer=0;ready(f.worker);f.sim.step();
 expect(f.worker.resume).toBeNull();
 expect(f.worker.order).not.toBe('build');
 expect(f.named.delivered.total).toBe(0);
});

it('at the no-materials fetch boundary, a site no longer owned by the band is not fetched for',()=>{
 const f=setup('plain'),before=f.sim.nodes.map(n=>[n.id,n.amount]);
 // Ownership differs before the first build attempt reaches its named site.
 // This fixture tests the guard, not a lawful conquest or ownership transfer.
 f.named.ownerBandId=f.worker.bandId+100;
 for(let i=0;i<65&&f.worker.order==='build';i++){ready(f.worker);f.sim.step();}
 expect(f.worker.order).toBeNull();expect(f.named.delivered.total).toBe(0);
 expect(f.sim.nodes.map(n=>[n.id,n.amount])).toEqual(before);
 expect(f.sim.interruptions.some(x=>x.personId===f.worker.id&&x.reason==='site_needs_materials')).toBe(true);
});
