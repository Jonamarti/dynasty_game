// Detached evidence, not simulation input. No side effects or re-scoring.
export const MAX_BYTES = 1_000_000;
const sha = (v, n) => typeof v === 'string' && new RegExp('^[0-9a-f]{'+n+'}$').test(v)
const integer = (v, min = 0) => Number.isSafeInteger(v) && v >= min
const finite = v => typeof v === 'number' && Number.isFinite(v)
const name = v => typeof v === 'string' && /^[a-zA-Z0-9._-]{1,80}$/.test(v)
const coord = v => Array.isArray(v) && v.length === 2 && v.every(x => finite(x) && Math.abs(x) <= 100000)
const object = v => Boolean(v) && Object.getPrototypeOf(v) === Object.prototype
const insist = (condition, field) => { if (!condition) throw new TypeError('Invalid trace report: ' + field) }
const select = (e, allowed, field, check) => {
  insist(object(e) && allowed.includes(e.kind), field)
  if (e.kind === 'not-measured') {
    insist(Object.keys(e).length === 1, field + ' unexpected value')
    return {kind:e.kind}
  }
  insist(Object.keys(e).length === 2 && check(e.value), field + ' value')
  return e
}
export function readTraceReport(json) {
  insist(typeof json === 'string' && json.length <= MAX_BYTES && new TextEncoder().encode(json).length <= MAX_BYTES, 'input size')
  const r = JSON.parse(json)
  if (object(r) && r.schemaVersion === 2) return readNativeV2(r);
  insist(object(r) && r.schema === 'dynasty-decision-report/v1', 'schema')
  insist(sha(r.build,40) && name(r.seed) && name(r.profile), 'provenance')
  insist(sha(r.checkpoint,64) && integer(r.startTick), 'checkpoint')
  insist(Array.isArray(r.samples) && r.samples.length >= 1 && r.samples.length <= 256, 'samples')
  const seen = new Set()
  const samples = r.samples.map(s => {
    insist(object(s) && integer(s.tick,r.startTick) && integer(s.actor,1) && sha(s.state,64), 'sample identity')
    const key = s.tick + '/' + s.actor
    insist(!seen.has(key), 'duplicate sample')
    seen.add(key)
    const raw = select(s.raw,['observed','not-measured'],'raw',v=>Array.isArray(v) && v.length<=128 && new Set(v.map(x=>x?.id)).size===v.length && v.every(x=>object(x) && name(x.id) && finite(x.score)))
    const admitted = select(s.admitted,['observed','not-measured'],'admitted',v=>Array.isArray(v) && v.length<=128 && new Set(v).size===v.length && v.every(name))
    const selection = select(s.selection,['observed','not-measured'],'selection',name)
    if (admitted.kind === 'observed' && raw.kind === 'observed') {
      insist(admitted.value.every(id=>raw.value.some(row=>row.id===id)), 'admitted option missing in raw rows')
    }
    if (selection.kind === 'observed' && admitted.kind === 'observed') {
      insist(admitted.value.includes(selection.value), 'selection missing in admitted options')
    }
    const route = select(s.frozenRoute,['derived','not-measured'],'frozen route',v=>object(v) && v.state===s.state && coord(v.start) && coord(v.goal) && ((v.status==='found' && integer(v.waypoints,1) && finite(v.tiles) && v.tiles >= 0) || (v.status==='unreachable' && v.waypoints===null && v.tiles===null)))
    const movement = select(s.movement,['observed','not-measured'],'movement',v=>object(v) && coord(v.from) && coord(v.to))
    const drink = select(s.drink,['observed','not-measured'],'drink',v=>object(v) && finite(v.units) && v.units>=0)
    const finalAction = select(s.finalAction,['observed','not-measured'],'final action',name)
    return {tick:s.tick,actor:s.actor,state:s.state,raw,admitted,selection,frozenRoute:route,movement,drink,finalAction}
  })
  return {schema:r.schema,build:r.build,seed:r.seed,profile:r.profile,checkpoint:r.checkpoint,startTick:r.startTick,samples}
}

// Presentation subset of the detached #233 producer. Unknown or absent fields
// must not be used to infer provenance, travel or a causal link to a decision.
function readNativeV2(r) {
  insist(integer(r.id,1) && integer(r.startTick) && integer(r.steps,1) && r.steps<=60 &&
    integer(r.endTick) && r.endTick-r.startTick===r.steps &&
    ['limit','dead','actor_unavailable'].includes(r.status) &&
    Array.isArray(r.frames) && r.frames.length===r.steps,'native trace header');
  const state = (x) => {
    insist(object(x) && x.actorId===r.id && name(x.action) && coord([x.x,x.y]),'native frame state');
    return {action:x.action, position:[x.x,x.y]};
  };
  const frames = r.frames.map((f,i)=>{
    const tick=r.startTick+i+1;
    insist(object(f) && f.tick===tick && integer(f.droppedDecisions) && integer(f.droppedEffects) &&
      Array.isArray(f.decisions) && f.decisions.length<=120 &&
      Array.isArray(f.effects) && f.effects.length<=512,'native frame');
    const before=state(f.before),after=f.after===null?null:state(f.after);
    const decisions=f.decisions.map(d=>{
      insist(object(d) && d.tick===tick && d.actorId===r.id && name(d.source) &&
        (d.chosen===null||name(d.chosen)) && (d.chosenRowIndex===null||integer(d.chosenRowIndex)) &&
        Array.isArray(d.rows) && d.rows.length<=256,'native decision');
      const rows=d.rows.map((row,index)=>{
        insist(object(row) && row.rowIndex===index && name(row.action) && finite(row.score) &&
          typeof row.permitted==='boolean' && typeof row.inFinalPool==='boolean','native decision row');
        return {action:row.action,score:row.score,permitted:row.permitted,inFinalPool:row.inFinalPool};
      });
      if(d.chosenRowIndex!==null) insist(rows[d.chosenRowIndex]?.action===d.chosen,'native selected row');
      return {selection:d.chosen,source:d.source,selectedRow:d.chosenRowIndex,rows};
    });
    const effects=f.effects.map(e=>{
      insist(object(e) && e.tick===tick && (e.actorId===null||integer(e.actorId,1)) &&
        integer(e.subjectId,1) && (e.actorId===r.id||e.subjectId===r.id) && name(e.kind),'native effect identity');
      const identity={kind:e.kind,actor:e.actorId,subject:e.subjectId};
      if(e.kind==='thermal_update'){
        insist(finite(e.buildingShelter) && finite(e.coldBefore) && finite(e.coldAfter),'native thermal witness');
        return {...identity,buildingShelter:e.buildingShelter,coldBefore:e.coldBefore,coldAfter:e.coldAfter};
      }
      if(e.kind==='water'){
        insist(['fresh','salt'].includes(e.source) && finite(e.thirstBefore) && finite(e.thirstAfter),'native water witness');
        return {...identity,source:e.source,thirstBefore:e.thirstBefore,thirstAfter:e.thirstAfter};
      }
      if(e.kind==='stop_notice'){
        insist(name(e.action) && name(e.reason),'native stop witness');
        return {...identity,action:e.action,reason:e.reason};
      }
      return identity;
    });
    return {tick,before,after,decisions,effects,droppedDecisions:f.droppedDecisions,droppedEffects:f.droppedEffects};
  });
  return {schema:'npc-trace/v2',actor:r.id,startTick:r.startTick,endTick:r.endTick,status:r.status,
    build:null,seed:null,checkpoint:null,frames};
}
