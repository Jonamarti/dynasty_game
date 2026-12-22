import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {runScenario,SCENARIOS} from './simcheck.ts';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {TERRITORY_RADIUS} from '../src/sim/systems/BandTerritory.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

const [name,mode,output]=process.argv.slice(2);
assert.ok(['stewards','smiths'].includes(name));
assert.ok(['before','after'].includes(mode));
const original=Simulation.prototype.lookForIntruders;
assert.equal(typeof original,'function');
const counts={passes:0,lookerPasses:0,positiveHeight:0,extendedEffectiveRadius:0,
  eligibleBeyondBareWithoutLight:0,eligibleBeyondBareWithEffectiveRadius:0,
  eligibleBeyondBareHeightOnly:0,darkOrOtherRadiusExclusion:0,
  expectedSightings:0,expectedBeyond:0,actualSightings:0,actualBeyond:0,
  indexedMismatchPasses:0,rangeMismatchPasses:0};
const examples=[];
const mismatch=[];
Simulation.prototype.lookForIntruders=function(...args){
  assert(telemetry.isEnabled());
  const sim=this;
  const oldDog=sim.dogSight;
  assert.equal(typeof oldDog,'function');
  const own=Object.prototype.hasOwnProperty.call(sim,'dogSight');
  const home=new Map(sim.bands.filter(b=>!b.outcast).map(b=>[b.id,b]));
  const outcast=sim.bands.find(b=>b.outcast)?.id;
  const before=telemetry.get('intruder_sighted');
  const beforeBeyond=telemetry.get('intruder_sighted_beyond_base');
  const bare=sim.config.sightRadius;
  let predicted=0,predictedBeyond=0;
  let indexed=0,indexedBeyond=0;
  counts.passes++;
  // Reuse the production dogSight callback exactly once per real looker.
  // Never call its telemetry-producing closure a second time.
  sim.dogSight=function(...dogArgs){
    const real=oldDog.apply(this,dogArgs);
    return function(looker){
      const effective=real(looker);
      counts.lookerPasses++;
      const h=home.get(looker.bandId);
      assert(h&&looker.alive&&looker.bandId!==outcast);
      const bonus=sim.world.sightBonusAt(looker.x,looker.y);
      const withoutDog=sim.sightOf(looker);
      const terrainRadius=bare+bonus;
      if(bonus>0)counts.positiveHeight++;
      if(effective>bare)counts.extendedEffectiveRadius++;
      const eligible=other=>other.alive&&other.bandId!==looker.bandId&&
        other.bandId!==outcast&&((other.x-h.homeX)**2+(other.y-h.homeY)**2<=TERRITORY_RADIUS**2);
      const distance2=other=>(other.x-looker.x)**2+(other.y-looker.y)**2;
      // Independent, read-only geometry audit. No mutable scratch or gameplay query is replaced.
      for(const other of sim.people){
        if(!eligible(other))continue;
        const d2=distance2(other),d=Math.sqrt(d2);
        if(d2<=effective*effective){predicted++;if(d>bare)predictedBeyond++;}
        if(d<=bare)continue;
        if(bonus>0&&d<=terrainRadius){
          counts.eligibleBeyondBareWithoutLight++;
          if(d>effective)counts.darkOrOtherRadiusExclusion++;
        }
        if(bonus>0&&d<=withoutDog)counts.eligibleBeyondBareHeightOnly++;
        if(d2<=effective*effective){
          counts.eligibleBeyondBareWithEffectiveRadius++;
          if(examples.length<12)examples.push({tick:sim.time.tick,looker:looker.id,other:other.id,
            distance:d,bonus,bare,effective,withoutDog,daylight:sim.time.daylight});
        }
      }
      // Exact independent index query; new output array, no production scratch.
      for(const other of sim.peopleHash.queryRadius(looker.x,looker.y,effective,[])){
        if(!eligible(other))continue;
        indexed++;if(Math.sqrt(distance2(other))>bare)indexedBeyond++;
      }
      return effective;
    };
  };
  let result;
  try {result=original.apply(sim,args);}
  finally{if(own)sim.dogSight=oldDog;else delete sim.dogSight;}
  const actual=telemetry.get('intruder_sighted')-before;
  const actualBeyond=telemetry.get('intruder_sighted_beyond_base')-beforeBeyond;
  counts.expectedSightings+=predicted;counts.expectedBeyond+=predictedBeyond;
  counts.actualSightings+=actual;counts.actualBeyond+=actualBeyond;
  if(predicted!==indexed||predictedBeyond!==indexedBeyond)counts.indexedMismatchPasses++;
  if(indexed!==actual||indexedBeyond!==actualBeyond)counts.rangeMismatchPasses++;
  if((predicted!==actual||predictedBeyond!==actualBeyond)&&mismatch.length<20)
    mismatch.push({tick:sim.time.tick,predicted,predictedBeyond,indexed,indexedBeyond,actual,actualBeyond});
  return result;
};
let report;
try{report=runScenario(SCENARIOS[name]);}
finally{Simulation.prototype.lookForIntruders=original;}
assert.equal(report.stepsSimulated,SCENARIOS[name].steps,'full scenario horizon');
assert.equal(counts.actualSightings,report.telemetry.intruder_sighted??0);
assert.equal(counts.actualBeyond,report.telemetry.intruder_sighted_beyond_base??0);
const hill=report.checks.find(c=>c.id==='hills-see-farther');
assert(hill);
const result={name,mode,steps:report.stepsSimulated,counts,examples,mismatch,hill,
  checks:report.checks,telemetry:report.telemetry};
writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log('SIGHT_OPPORTUNITY '+JSON.stringify({name,mode,steps:result.steps,counts,examples,mismatch,hill}));
