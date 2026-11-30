/** Read-only checkpoint reproducer for #58 / #67. The ordinary validator remains authoritative. */
import { Simulation } from '../src/sim/core/Simulation.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { toCheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';
import { FIXTURE_RECIPES } from './fixtures.ts';
import { SCENARIOS } from './simcheck.ts';

const recipe=FIXTURE_RECIPES.find(r=>r.name==='band_with_shelter');
if(!recipe)throw Error('Missing fixture recipe');
const scenario=SCENARIOS[recipe.scenario]!;
const config={...scenario.config,seed:recipe.seed};
// runScenario enables telemetry before constructing the fixture.
telemetry.reset(); telemetry.enable();
const sim=scenario.create?.(config)??new Simulation(config);
scenario.setup?.(sim);
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
const outside=(x:number,y:number)=>!Number.isFinite(x)||!Number.isFinite(y)||!sim.world.inBounds(x,y);
const groups=()=>({resourceNode:sim.nodes,building:sim.buildings,tree:sim.trees,itemPile:sim.piles,corpse:sim.corpses,animal:sim.animals,inscription:sim.inscriptions});
const badObjects=()=>Object.entries(groups()).flatMap(([kind,objects])=>objects.filter(o=>outside(o.x,o.y)).map(o=>{
 const extra='contents' in o?{contents:o.contents.entries(),ownerId:o.ownerId,droppedTick:o.droppedTick}:
  'diedTick' in o?{personId:o.person.id,diedTick:o.diedTick}: 'species' in o?{species:o.species}:{};
 return {kind,id:o.id,x:o.x,y:o.y,...extra};
}));
let first:unknown=null;
let activeDrop:unknown=null;
let count=0;
const originalDropAt=sim.dropAt.bind(sim);
sim.dropAt=(...args:Parameters<Simulation['dropAt']>)=>{
 const [x,y,itemId,amount]=args;
 const result=originalDropAt(...args);
 if(!activeDrop&&outside(Math.round(x),Math.round(y))){
  activeDrop={tick:sim.time.tick,x,y,itemId,amount,stack:new Error().stack,objects:badObjects()};
  console.log('DROP_EDGE '+JSON.stringify(activeDrop));
 }
 return result;
};
for(let step=0;step<recipe.steps;step++){
 sim.step();
 const bad=badObjects();
 if(bad.length){count++;if(!first){
  first={tick:sim.time.tick,objects:bad,actors:sim.livingPeople().filter(p=>bad.some(o=>Math.hypot(p.x-o.x,p.y-o.y)<2)).map(p=>({id:p.id,x:p.x,y:p.y,action:p.action,inventory:p.inventory.entries()}))};
  console.log('FIRST_OUTSIDE '+JSON.stringify(first));
 }}
}
let checkpoint='ok';
try{toCheckpointRecord(sim);}catch(e){checkpoint=String(e);}
console.log('BOUNDS_RESULT '+JSON.stringify({fixture:recipe.name,seed:recipe.seed,steps:recipe.steps,width:sim.world.width,height:sim.world.height,alive:sim.livingPeople().length,first,activeDrop,ticksWithOutsideObjects:count,finalObjects:badObjects(),checkpoint}));
telemetry.disable();
