/** #174 independent supplied-opportunity audit. Prepared initial conditions,
 * real clock, executor, corpse settlement, sighting and memory; no per-tick
 * pregnancy/position resets and no production or acceptance changes. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {gestationDays,trimesterOf} from '../src/sim/entities/Pregnancy.ts';
import {SIGHTING_EVERY} from '../src/sim/social/Fear.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const [arm,path]=process.argv.slice(2).filter(s=>s!=='--');
assert((arm==='master'||arm==='hydration')&&path);
function fingerprint(sim:Simulation){
 return createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
}
function pregnancy(cross:boolean){
 const sim=new Simulation({seed:'pregnancy-midway',world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0},
  population:{bands:1,peoplePerBand:8,conceptionChance:0},motivation:{nightSleep:false},
  needs:{hungerRate:0,thirstRate:0,coldRate:0,fatigueRate:0,circadianAmplitude:0}});
 const woman=sim.people.find(p=>p.sex==='female'&&!p.isChild)!;
 assert(woman);
 const tree=sim.trees.find(t=>t.standing&&t.isMature&&sim.world.sameRegion(woman.x,woman.y,t.x,t.y))!;
 assert(tree);
 woman.x=tree.x;woman.y=tree.y;woman.knownTech.add('hafting');woman.inventory.add('handaxe',1);
 woman.needs.hunger=woman.needs.thirst=woman.needs.cold=woman.needs.fatigue=0;
 woman.health=100;
 woman.pregnant=true;woman.pregnantBy=null;
 const boundary=Math.floor(gestationDays(woman)/3);
 woman.gestationLeft=boundary+(cross?1:2);
 assert.equal(trimesterOf(woman),2);
 const perDay=sim.config.time.ticksPerDay;
 sim.time.tick=perDay-7;
 assert(sim.order(woman,'chop',{treeId:tree.id}),sim.lastRefusal??'order rejected');
 for(let i=0;i<6;i++)sim.step();
 assert.equal(sim.time.tick,perDay-1);
 assert.equal(woman.action,'chop','must have a real ongoing heavy job before midnight');
 assert(tree.chopProgress>0,'must bank actual felling work');
 const before={left:woman.gestationLeft,third:trimesterOf(woman),action:woman.action,progress:tree.chopProgress};
 sim.interruptions.length=0;
 const stopBefore=telemetry.get('abandoned_too_heavy_with_child');
 sim.step();
 const after={left:woman.gestationLeft,third:trimesterOf(woman),action:woman.action,progress:tree.chopProgress,
  refusal:sim.interruptions.some(n=>n.personId===woman.id&&n.reason==='too_heavy_with_child'),
  stopDelta:telemetry.get('abandoned_too_heavy_with_child')-stopBefore};
 assert.equal(after.left,before.left-1,'real daily gestation decrement');
 assert.equal(after.third,cross?3:2);
 if(cross){assert.notEqual(after.action,'chop');assert(after.refusal);assert.equal(after.stopDelta,1);}
 else{assert.equal(after.action,'chop');assert(!after.refusal);assert.equal(after.stopDelta,0);assert(after.progress>before.progress);}
 return {kind:cross?'crossing':'still-second-third',before,after,digest:fingerprint(sim)};
}
type BodyVariant='near-fresh'|'far-fresh'|'near-unidentifiable';
function body(variant:BodyVariant){
 const sim=new Simulation({seed:'corpse-test',world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0},motivation:{nightSleep:false},
  needs:{hungerRate:0,thirstRate:0,coldRate:0,fatigueRate:0,circadianAmplitude:0}});
 const [victim,spouse]=sim.people;
 assert(victim&&spouse&&sim.people.length===2);
 for(const p of [victim,spouse]){
  p.age=25*p.daysPerYear;p.pregnant=false;p.health=100;
  p.needs.hunger=p.needs.thirst=p.needs.cold=p.needs.fatigue=0;
  p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.order=null;
  assert(p.alive&&!p.isChild&&!p.isPlayer);
 }
 victim.spouseId=spouse.id;spouse.spouseId=victim.id;
 sim.relationships.edge(spouse.id,victim.id).familiarity=40;
 const vx=Math.floor(victim.x),vy=Math.floor(victim.y);
 assert(sim.world.isWalkable(vx,vy));
 const far=variant==='far-fresh';
 let spot:{x:number;y:number}|null=null;
 for(let y=1;y<sim.world.height-1&&!spot;y++)for(let x=1;x<sim.world.width-1&&!spot;x++){
  if(!sim.world.isWalkable(x,y)||!sim.world.sameRegion(vx,vy,x,y))continue;
  const d=Math.hypot(x-victim.x,y-victim.y);
  if(far?d>sim.config.sightRadius*2:d>=1&&d<2)spot={x,y};
 }
 assert(spot,'prepared walkable witness position');
 spouse.x=spot.x;spouse.y=spot.y;
 // Start two ticks before an actual daylight sighting pass, so an initially
 // distant person cannot plausibly walk into range. No ongoing teleportation.
 const midday=Math.floor(sim.config.time.ticksPerDay/2);
 const sample=Math.floor(midday/SIGHTING_EVERY)*SIGHTING_EVERY;
 sim.time.tick=sample-2;
 const distance=Math.hypot(spouse.x-victim.x,spouse.y-victim.y);
 assert(far?distance>sim.config.sightRadius:distance<sim.sightOf(spouse));
 victim.die('old age');
 sim.step();
 assert.equal(sim.corpses.length,1);
 const corpse=sim.corpses[0]!;
 assert(corpse.person===victim);
 assert.equal(corpse.foundBy.size,0,'body must exist before the first sighting pass');
 assert.equal(spouse.spouseId,victim.id,'death itself does not reveal the news');
 if(variant==='near-unidentifiable')corpse.dismembered=true; // prepared condition, not a dismember action test
 const before={spouse:spouse.spouseId,distance,first:telemetry.get('corpse_first_found')};
 sim.step();
 assert.equal(sim.time.tick,sample);
 const after={spouse:spouse.spouseId,found:corpse.foundBy.has(spouse.id),
  named:spouse.memory.all().some(m=>m.type==='body_found'&&m.actorId===victim.id),
  first:telemetry.get('corpse_first_found')-before.first,remains:telemetry.get('remains_found'),
  distance:Math.hypot(spouse.x-corpse.x,spouse.y-corpse.y)};
 if(variant==='near-fresh'){assert(after.found&&after.named);assert.equal(after.spouse,null);assert.equal(after.first,1);}
 else if(far){assert(!after.found&&!after.named);assert.equal(after.spouse,victim.id);assert.equal(after.first,0);}
 else{assert(after.found&&!after.named);assert.equal(after.spouse,victim.id);assert.equal(after.first,1);assert.equal(after.remains,1);}
 assert.equal(telemetry.get('death_settled'),1);
 return {kind:variant,before,after,digest:fingerprint(sim)};
}
const cases=[()=>pregnancy(true),()=>pregnancy(false),()=>body('near-fresh'),()=>body('far-fresh'),()=>body('near-unidentifiable')];
const rows=[];
for(const trial of cases){
 const run=()=>{telemetry.reset();telemetry.enable();try{return trial();}finally{telemetry.disable();telemetry.reset();}};
 const a=run(),b=run();
 assert.equal(stableJson(a),stableJson(b),'same-arm deterministic replay');
 rows.push({...a,replay:true});
}
const result={arm,rows,limit:'Direct supplied opportunity only: prepared pregnancy, explicit chop order, staged death and visibility. No forced births or deaths in farmers; no autonomous population or search-rate claim. Historical N/A and strict gate remain unchanged.'};
writeFileSync(path,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
