/** Temporary owner-authorized CI policy #182. The classification is evidence,
 * not a pass. Keep other layers strict until their mixed predicates are split. */
import { classifyMatrix } from './matrix-classification-lib.ts';

export const MATRIX_GATE_MODE = 'capabilities-first' as 'capabilities-first' | 'historical-strict';
type Mode = typeof MATRIX_GATE_MODE;
type Shard = {part:number;total:number};

export function evaluateMatrixGate(baseline:unknown,actual:unknown,details:unknown,catalog:unknown,
 shard?:Shard,mode:Mode=MATRIX_GATE_MODE) {
 if(mode!=='capabilities-first'&&mode!=='historical-strict')throw Error('Unknown matrix gate mode');
 // Recompute and validate the full inventory and measurement join rather than
 // trusting a supplied classification report or a process exit code.
 const report=classifyMatrix(baseline,actual,details,catalog,shard);
 const adverse=report.rows.filter(row=>row.regression);
 // A mixed predicate can have an unexercised natural opportunity without
 // observing a mechanical violation. Keep the exception exact and fail
 // closed on unknown reasons; do not make all N/A or all trial outcomes
 // informational. The full prepared trial fixture remains mandatory.
 const canPause=(row:typeof adverse[number])=>mode==='capabilities-first'&&(
  row.layer==='emergence'||(
   row.id==='trials-accumulate'&&row.layer==='interaction'&&
   row.from==='passed'&&row.to==='na'&&
   row.detail==='nothing was proven, so nothing was tried more than once'
  ));
 const paused=adverse.filter(canPause);
 const blocking=adverse.filter(row=>!canPause(row));
 return {schema:1,mode,shard:report.shard,scenarioCount:report.scenarioCount,
  instanceCount:report.instanceCount,historicalRegressionCount:adverse.length,
  status:blocking.length?'blocked':'accepted-under-policy',
  paused,blocking,totals:report.totals};
}
export function renderMatrixGate(report:ReturnType<typeof evaluateMatrixGate>) {
 const esc=(s:string)=>s.replaceAll('|','\\|').replace(/[\r\n]+/g,' ');
 const lines=['# Temporary matrix acceptance policy (#182)','',
  'Mode: '+report.mode,'Verdict: **'+report.status+'**',
  'Historical adverse transitions: '+report.historicalRegressionCount,
  'Blocking: '+report.blocking.length+'; paused: '+report.paused.length,
  'All observed statuses retained. Paused is NOT a passed check or a reference advance.',
  '', '| Scenario / check | Layer | Historical → observed | Gate | Measurement |',
  '| --- | --- | --- | --- | --- |'];
 for(const [label,rows] of [['blocking',report.blocking],['paused (not passed)',report.paused]] as const)
  for(const row of rows)lines.push('| '+[row.scenario+'/'+row.id,row.layer,row.from+' → '+row.to,label,row.detail].map(esc).join(' | ')+' |');
 return lines.join('\n')+'\n';
}
