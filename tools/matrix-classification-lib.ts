/** Shadow diagnostics only: never replace the frozen baseline or CI verdict. */
import {parseScenarioMatrix,validateMatrixCoverage,type ScenarioMatrixRecord} from './baseline-diff-lib.ts';

export const LAYERS=['integrity','controlled-capability','conditional-capability','interaction','emergence','performance'] as const;
export type Layer=typeof LAYERS[number];
type Status='passed'|'failed'|'na';
type Classification={id:string;layer:Layer;domain:string;rationale:string;note?:string};
type Observation={id:string;status:Status;detail:string};
type Shard={part:number;total:number};
const isRecord=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const isLayer=(x:unknown):x is Layer=>typeof x==='string'&&(LAYERS as readonly string[]).includes(x);
const isStatus=(x:unknown):x is Status=>x==='passed'||x==='failed'||x==='na';
function states(r:ScenarioMatrixRecord){
 const result=new Map<string,Status>();
 for(const status of ['passed','failed','na'] as const)for(const id of r[status])result.set(id,status);
 return result;
}

/** All registered checks must be reviewed, including historical n/a rows.
 * An array, not a JSON map, makes duplicate check IDs detectable. */
export function validateClassification(input:unknown,baseline:readonly ScenarioMatrixRecord[]):Map<string,Classification>{
 if(!isRecord(input)||input.schema!==1||input.mode!=='classification-only'||
   typeof input.reference!=='string'||!(/^[a-f0-9]{40}$/i).test(input.reference)||!Array.isArray(input.checks))
   throw new Error('Invalid classification header');
 const expected=new Set(baseline.flatMap(r=>[...r.passed,...r.failed,...r.na]));
 if(!expected.size)throw new Error('Empty baseline check inventory');
 const result=new Map<string,Classification>();
 for(const row of input.checks as unknown[]){
  if(!isRecord(row)||!nonempty(row.id)||!isLayer(row.layer)||!nonempty(row.domain)||!nonempty(row.rationale)||
    (row.note!==undefined&&!nonempty(row.note)))throw new Error('Invalid classification row');
  if(result.has(row.id))throw new Error('Duplicate classification: '+row.id);
  if(!expected.has(row.id))throw new Error('Unexpected classified check: '+row.id);
  result.set(row.id,{id:row.id,layer:row.layer,domain:row.domain,rationale:row.rationale,
    ...(typeof row.note==='string'?{note:row.note}:{})});
 }
 for(const id of expected)if(!result.has(id))throw new Error('Missing classification: '+id);
 return result;
}

/** Require a complete one-to-one join of actual statuses and observations.
 * Don't report missing data as a change in society. */
function measurements(input:unknown,actual:readonly ScenarioMatrixRecord[]){
 if(!isRecord(input)||input.version!==1||!Array.isArray(input.scenarios))throw new Error('Invalid measurements header');
 const expected=new Map(actual.map(r=>[r.name,states(r)]));
 const result=new Map<string,Map<string,Observation>>();
 for(const row of input.scenarios as unknown[]){
  if(!isRecord(row)||!nonempty(row.name)||!Array.isArray(row.checks))throw new Error('Invalid measurement scenario');
  if(result.has(row.name))throw new Error('Duplicate measurement scenario: '+row.name);
  const known=expected.get(row.name);
  if(!known)throw new Error('Unexpected measurement scenario: '+row.name);
  const found=new Map<string,Observation>();
  for(const item of row.checks as unknown[]){
   if(!isRecord(item)||!nonempty(item.id)||!isStatus(item.status)||!nonempty(item.detail))throw new Error('Invalid measurement in '+row.name);
   if(found.has(item.id))throw new Error('Duplicate measurement: '+row.name+'/'+item.id);
   if(known.get(item.id)!==item.status)throw new Error('Missing check or status mismatch: '+row.name+'/'+item.id);
   found.set(item.id,{id:item.id,status:item.status,detail:item.detail});
  }
  for(const id of known.keys())if(!found.has(id))throw new Error('Missing measurement: '+row.name+'/'+id);
  for(const [status,field] of [['passed','passed'],['failed','failed'],['na','notApplicable']] as const){
   if(row[field]!==[...found.values()].filter(x=>x.status===status).length)throw new Error('Measurement count mismatch: '+row.name+'/'+field);
  }
  result.set(row.name,found);
 }
 for(const name of expected.keys())if(!result.has(name))throw new Error('Missing measurement scenario: '+name);
 return result;
}
const isRegression=(from:Status,to:Status)=>to==='failed'&&from!=='failed'||from==='passed'&&to==='na';
function disposition(layer:Layer,from:Status,to:Status){
 if(to==='na'&&from==='passed')return 'coverage-lost';
 if(to!=='failed')return to==='na'?'not-exercised':'observed-pass';
 if(layer==='integrity'||layer==='controlled-capability')return 'strict-mechanism-investigation';
 if(layer==='conditional-capability')return 'conditional-mechanism-investigation';
 if(layer==='interaction')return 'causal-interaction-investigation';
 if(layer==='emergence')return 'emergent-outcome-investigation';
 return 'performance-investigation';
}
export function classifyMatrix(baselineInput:unknown,actualInput:unknown,detailsInput:unknown,catalogInput:unknown,shard?:Shard){
 if(shard&&(!Number.isSafeInteger(shard.part)||!Number.isSafeInteger(shard.total)||shard.part<1||shard.total<1||shard.part>shard.total))
   throw new Error('Invalid shard');
 const baseline=parseScenarioMatrix(baselineInput),actual=parseScenarioMatrix(actualInput);
 const coverage=validateMatrixCoverage(baseline,actual,shard);
 if(coverage.length)throw new Error('Matrix coverage: '+coverage.join('; '));
 const classes=validateClassification(catalogInput,baseline);
 const observed=measurements(detailsInput,actual);
 const prior=new Map(baseline.map(r=>[r.name,states(r)]));
 const rows=actual.flatMap(r=>[...states(r)].map(([id,to])=>{
  const from=prior.get(r.name)!.get(id)!;
  return {scenario:r.name,...classes.get(id)!,from,to,regression:isRegression(from,to),
    disposition:disposition(classes.get(id)!.layer,from,to),detail:observed.get(r.name)!.get(id)!.detail};
 }));
 const totals=LAYERS.map(layer=>{
  const subset=rows.filter(r=>r.layer===layer);
  return {layer,registeredTypes:[...classes.values()].filter(r=>r.layer===layer).length,
    instances:subset.length,passed:subset.filter(r=>r.to==='passed').length,
    failed:subset.filter(r=>r.to==='failed').length,na:subset.filter(r=>r.to==='na').length,
    newFailures:subset.filter(r=>r.regression&&r.to==='failed').length,
    lostCoverage:subset.filter(r=>r.regression&&r.to==='na').length,
    inheritedFailures:subset.filter(r=>r.from==='failed'&&r.to==='failed').length,
    recovered:subset.filter(r=>r.from==='failed'&&r.to==='passed').length};
 });
 return {schema:1,mode:'shadow-classification' as const,comparison:'frozen-historical-baseline' as const,
   shard:shard??null,scenarioCount:actual.length,registeredTypes:classes.size,
   instanceCount:rows.length,regressionCount:rows.filter(r=>r.regression).length,totals,rows};
}
export function renderClassification(report:ReturnType<typeof classifyMatrix>){
 const esc=(s:string)=>s.replaceAll('|','\\|').replace(/[\r\n]+/g,' ');
 const lines=['# Mechanism-first matrix diagnostics (shadow only)','',
 'Comparison: frozen historical baseline, NOT an exact current-master causal experiment.',
 'All existing CI gates remain in force. Categories prioritize evidence; they do not approve failures.',
 'A lost opportunity is not an observed pass. An outcome change is not automatically a defect.',
 '', 'Scenarios: '+report.scenarioCount+'; checks: '+report.instanceCount+'; worsening transitions: '+report.regressionCount,
 '', '| Layer | Passed | Failed | N/A | New failures | Lost coverage | Inherited failures | Recovered |',
 '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'];
 for(const r of report.totals)lines.push('| '+[r.layer,r.passed,r.failed,r.na,r.newFailures,r.lostCoverage,r.inheritedFailures,r.recovered].join(' | ')+' |');
 lines.push('','## Changed statuses and inherited failures','',
 '| Scenario / check | Layer | Historical → current | Disposition | Actual measurement |',
 '| --- | --- | --- | --- | --- |');
 for(const r of report.rows.filter(r=>r.from!==r.to||r.to==='failed')){
  lines.push('| '+[r.scenario+'/'+r.id,r.layer,r.from+' → '+r.to,r.disposition,r.detail].map(esc).join(' | ')+' |');
 }
 lines.push('','Full JSON includes every status and observation, including unchanged N/A rows.','');
 return lines.join('\n');
}
