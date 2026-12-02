/** M16 diagnostic only. Exact scenario setup, no extra simulation decisions or RNG draws.
 * A digest pass locates differences in observed actor, decision and store state.
 * A second pass captures only the corresponding windows, including exact inventory
 * mutations. It is not a full per-tick checkpoint comparison.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { Brain, type BrainContext } from '../src/sim/ai/Brain.ts';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { capacityFor, itemCapacityFor } from '../src/sim/core/Carry.ts';
import { knowsPoisonous } from '../src/sim/core/Macros.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { Inventory } from '../src/sim/entities/Item.ts';
import { ResourceNode } from '../src/sim/entities/ResourceNode.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import { toCheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';
import { checkpointFingerprint } from './checkpoint-fingerprint.ts';
import { SCENARIOS } from './simcheck.ts';

const name = process.env.DIAG_SCENARIO ?? '';
const scenario = SCENARIOS[name];
if (!scenario || scenario.world) throw new Error('Unsupported scenario ' + name);
const mode = process.env.DIAG_MODE ?? 'digest';
if (mode !== 'digest' && mode !== 'window') throw new Error('Unsupported diagnostic mode');
const wanted = new Set<number>(JSON.parse(process.env.DIAG_WINDOWS ?? '[]'));
if (mode === 'window' && [...wanted].some(n => !Number.isSafeInteger(n) || n < 1 || n > scenario.steps)) throw new Error('Invalid windows');
telemetry.reset(); telemetry.enable();
const sim = scenario.create?.(scenario.config) ?? new Simulation(scenario.config);
scenario.setup?.(sim);
if (!sim.player) sim.headlessFocusBand ??= sim.livingPeople()[0]?.bandId ?? null;
const initialIds = new Set(sim.peopleById.keys());
const initial = checkpointFingerprint(toCheckpointRecord(sim));
const hash = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex');
function actor(p: Person) {
  return { id:p.id,name:p.name,band:p.bandId,alive:p.alive,death:p.causeOfDeath,
    x:p.x,y:p.y,age:p.age,health:p.health,needs:{...p.needs},
    household:p.householdId,spouse:p.spouseId,pregnant:p.pregnant,
    action:p.action,timer:p.actionTimer,order:p.order,building:p.targetBuildingId,
    item:p.targetItemId,requested:p.targetItemCount,node:p.targetNodeId,
    tree:p.targetTreeId,animal:p.targetAnimalId,pile:p.targetPileId,
    targetX:p.targetX,targetY:p.targetY,
    inventory:p.inventory.entries(),carrying:p.carrying,
    capacity:capacityFor(p,sim.config.carry),plantLore:p.knownTech.has('plant_lore'),
    knownPoison:knowsPoisonous(p,'toxic_berries'),
    eaten:[...p.eatenToday.entries()] };
}
function people() { return [...sim.peopleById.values()].sort((a,b)=>a.id-b.id).map(actor); }
function stocks() {
  return { buildings:sim.buildings.map(b=>({id:b.id,type:b.def.id,band:b.ownerBandId,
    x:b.x,y:b.y,complete:b.complete,ruined:b.ruined,places:b.def.places??0,
    progress:b.progress,delivered:b.delivered.entries(),stock:b.store.entries()})),
    piles:sim.piles.map(p=>({id:p.id,x:p.x,y:p.y,owner:p.ownerId,stock:p.contents.entries()})) };
}
function resources() {
  return {nodes:sim.nodes.map(n=>({id:n.id,item:n.itemId,x:n.x,y:n.y,amount:n.amount})),
    trees:sim.trees.filter(t=>t.standing).map(t=>({id:t.id,x:t.x,y:t.y,fruit:t.fruit}))};
}
function owners() {
  const m=new Map<Inventory,string>();
  for (const p of sim.peopleById.values()) m.set(p.inventory,'person:'+p.id);
  for (const b of sim.buildings) {m.set(b.store,'store:'+b.id);m.set(b.delivered,'site:'+b.id);}
  for (const p of sim.piles) m.set(p.contents,'pile:'+p.id);
  return m;
}
let detailed=false;
let scoreRows: unknown[]=[];
let detailedScores: unknown[]=[];
type Mutation={kind:string,item:string,requested:number,source?:Inventory,destination?:Inventory,
  before?:number,after?:number,actual:number,node?:number};
let mutations: Mutation[]=[];
const score=Brain.prototype.score,add=Inventory.prototype.add,remove=Inventory.prototype.remove,
  transfer=Inventory.prototype.transferTo,take=ResourceNode.prototype.take;
Brain.prototype.score=function(p:Person,ctx:BrainContext){
  const before=detailed?actor(p):undefined;
  const result=score.call(this,p,ctx);
  const found=result.found;
  const row={id:p.id,scores:result.scores.map(s=>({id:s.id,score:s.score})),
    food:found.foodToEat,water:found.water,foodNode:found.foodNode?.id??null,
    fruitTree:found.fruitTree?.id??null,larder:found.larderTarget?.id??null,
    takeItem:found.takeItemId,takeCount:found.takeItemCount,
    store:found.storeTarget?.id??null,storeItem:found.storeItemId,storeCount:found.storeItemCount,
    restShelter:found.restShelter?.id??null,shelter:found.shelter?.id??null};
  scoreRows.push(row);
  if(detailed) {
    const ids=new Set([...p.inventory.entries().map(([id])=>id), 'toxic_berries','berries']);
    for(const id of [found.foodToEat,found.takeItemId,found.storeItemId])if(id)ids.add(id);
    detailedScores.push({before,decision:row,
      itemCaps:Object.fromEntries([...ids].map(id=>[id,itemCapacityFor(p,sim.config.carry,id)]))});
  }
  return result;
};
Inventory.prototype.add=function(itemId:string,count=1){
  if(!detailed)return add.call(this,itemId,count);
  const before=this.count(itemId);const result=add.call(this,itemId,count);const after=this.count(itemId);
  mutations.push({kind:'add',item:itemId,requested:count,destination:this,before,after,actual:after-before});
  return result;
};
Inventory.prototype.remove=function(itemId:string,count=1){
  if(!detailed)return remove.call(this,itemId,count);
  const before=this.count(itemId);const actual=remove.call(this,itemId,count);
  mutations.push({kind:'remove',item:itemId,requested:count,source:this,before,after:this.count(itemId),actual});
  return actual;
};
Inventory.prototype.transferTo=function(...args:Parameters<Inventory['transferTo']>){
  const actual=transfer.apply(this,args);
  if(detailed)mutations.push({kind:'transfer (includes internal add/remove)',item:args[1],requested:args[2],source:this,destination:args[0],actual});
  return actual;
};
ResourceNode.prototype.take=function(units:number){
  if(!detailed)return take.call(this,units);
  const before=this.amount,actual=take.call(this,units);
  mutations.push({kind:'node.take',item:this.itemId,requested:units,node:this.id,before,after:this.amount,actual});
  return actual;
};
const frames: unknown[]=[];
const limit=mode==='digest'?scenario.steps:Math.max(0,...wanted);
try{
  for(let step=1;step<=limit;step++){
    detailed=mode==='window'&&wanted.has(step);
    scoreRows=[];detailedScores=[];mutations=[];
    const prior=detailed?{people:people(),stocks:stocks(),resources:resources()}:null;
    const beforeOwners=detailed?owners():null;
    sim.step();
    const p=people(),s=stocks();
    const hashes={people:hash(p),scores:hash(scoreRows),stocks:hash(s)};
    if(mode==='digest')frames.push({step,tick:sim.time.tick,...hashes});
    else if(detailed){
      const afterOwners=owners();
      const label=(inv?:Inventory)=>inv?(beforeOwners?.get(inv)??afterOwners.get(inv)??'unmapped'):null;
      frames.push({step,tick:sim.time.tick,...hashes,prior,after:{people:p,stocks:s,resources:resources()},
        decisions:detailedScores,mutations:mutations.map(({source,destination,...m})=>({...m,source:label(source),destination:label(destination)}))});
    }
  }
}finally{Brain.prototype.score=score;Inventory.prototype.add=add;Inventory.prototype.remove=remove;
  Inventory.prototype.transferTo=transfer;ResourceNode.prototype.take=take;}
const all=[...sim.peopleById.values()];
const deaths:Record<string,number>={};
for(const p of all)if(!p.alive){const cause=p.causeOfDeath??'unknown';deaths[cause]=(deaths[cause]??0)+1;}
const summary={alive:sim.livingPeople().length,births:all.filter(p=>!initialIds.has(p.id)).length,deaths,
  roofs:sim.buildings.filter(b=>b.complete&&!b.ruined&&(b.def.places??0)>0&&b.def.shelter>0).length,
  counters:Object.fromEntries(Object.entries(telemetry.snapshot()).filter(([k])=>/concep|birth|roof|sleep|poison|ate_|hunger|thirst|withdraw|stored/.test(k)))};
writeFileSync(process.env.DIAG_OUTPUT??'paired-digest.json',JSON.stringify({name,seed:scenario.config.seed,steps:scenario.steps,initial,frames,summary})+'\n');
console.log('DIAG_SUMMARY '+JSON.stringify({name,mode,seed:scenario.config.seed,initial,limit,summary}));
