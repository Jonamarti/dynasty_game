import assert from 'node:assert/strict';
import {Pathfinder,DEFAULT_MAX_EXPANSIONS} from '../src/sim/core/Pathfinder.ts';
import {operationalWell} from '../src/sim/core/WaterPolicy.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

// In a private lab instance only. Original findWater runs exactly once and
// unchanged. Extra A* uses separate scratch arrays and never the live budget.
export function observeWaterOffers(sim,focus) {
  const b=sim.brain,original=b.findWater,lookups=[];
  assert.equal(typeof original,'function');
  assert.equal(typeof b.canTravelTo,'function');
  const route=new Pathfinder(sim.world,(x,y)=>sim.isFinishedDitchTile(x,y));
  function path(p,t,ctx) {
    if(!t)return null;
    const pass=sim.movementSystem.passMode(p);
    const raider=sim.movementSystem.isActiveRaider(p,ctx.time.tick);
    const enabled=telemetry.isEnabled();
    if(enabled)telemetry.disable();
    try {
      const status=route.find(p.x,p.y,t.x,t.y,DEFAULT_MAX_EXPANSIONS,-1,pass,raider);
      let steps=0,x=p.x,y=p.y;
      if(status===0||status===1) {
        for(let i=0;i<route.routeLength;i++) {
          const wx=route.route[2*i], wy=route.route[2*i+1];
          steps+=Math.hypot(wx-x,wy-y); x=wx;y=wy;
        }
        steps+=Math.hypot(t.x-x,t.y-y);
      }
      return {pass,status:['found','same_tile','no_route','budget_exhausted'][status],
        distance:status===0||status===1?steps:null, expanded:route.lastExpanded};
    } finally { if(enabled)telemetry.enable(); }
  }
  b.findWater=function(p,ctx,onGate) {
    if(p!==focus) return original.call(this,p,ctx,onGate);
    let offer=null;
    const result=original.call(this,p,ctx,gate=>{offer=gate;onGate?.(gate);});
    assert(offer && offer.scope==='water_offer','real offer witness missing');
    const sight=ctx.sightRadius,world=ctx.world;
    const wells=ctx.buildings.filter(w=>w.def.id==='well').map(w=>{
      const t={x:w.centerX,y:w.centerY},d=p.distanceTo(t);
      const known=d<=sight?'visible':p.placeMemory.hasNear('building:well',t.x,t.y)?'remembered':null;
      const sameRegion=world.sameRegion(p.x,p.y,t.x,t.y),admitted=b.canTravelTo(p,t.x,t.y,ctx);
      return {id:w.id,target:t,d,known,operational:operationalWell(w),sameRegion,travelGate:admitted,route:path(p,t,ctx)};
    });
    const shoreline=tile=>b.canTravelTo(p,tile.x,tile.y,ctx);
    const vs=(ctx.freshShoreHash??ctx.shoreHash).findNearest(p.x,p.y,sight,shoreline);
    const ms=p.placeMemory.nearest('water',p.x,p.y,t=>world.isFreshShore(t.x,t.y)&&shoreline(t));
    const shore=vs&&ms?(p.distanceTo(vs)<=p.distanceTo(ms)?vs:ms):(vs??ms);
    const shoreInfo=shore?{target:{x:shore.x,y:shore.y},d:p.distanceTo(shore),
      known:shore===vs?'visible':'remembered',route:path(p,shore,ctx)}:null;
    const nearest=wells.filter(w=>w.operational&&w.known!==null&&w.travelGate)
      .reduce((a,c)=>a===null||c.d<a.d?c:a,null);
    const expected=nearest&&(!shoreInfo||nearest.d<shoreInfo.d)?nearest.target:shoreInfo?.target??null;
    assert.deepEqual(result&&{x:result.x,y:result.y},expected,'diagnostic classification disagrees with observed selection');
    lookups.push({tick:ctx.time.tick,x:p.x,y:p.y,sight,offer,shore:shoreInfo,wells});
    return result;
  };
  return lookups;
}
