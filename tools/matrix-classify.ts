import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {classifyMatrix,renderClassification} from './matrix-classification-lib.ts';

try {
 const args=process.argv.slice(2).filter(x=>x!=='--');
 const [baseline,actual,details,catalog,json,markdown,...extra]=args;
 if(!baseline||!actual||!details||!catalog||!json||!markdown||extra.length>2||
    (extra.length!==0&&(extra.length!==2||extra[0]!=='--shard')))
  throw new Error('Usage: matrix-classify <baseline.json> <actual.json> <details.json> <catalog.json> <report.json> <report.md> [--shard part/total]');
 let shard: {part:number;total:number}|undefined;
 if(extra.length){
  const m=/^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(extra[1]!);
  if(!m)throw new Error('Invalid shard');
  shard={part:Number(m[1]),total:Number(m[2])};
 }
 const inputs=[baseline,actual,details,catalog];
 const outputs=[json,markdown];
 if(new Set(outputs.map(p=>resolve(p))).size!==2||outputs.some(out=>inputs.some(input=>resolve(input)===resolve(out))))
  throw new Error('Report paths must be distinct and cannot overwrite inputs');
 const read=(p:string):unknown=>JSON.parse(readFileSync(p,'utf8'));
 const report=classifyMatrix(read(baseline),read(actual),read(details),read(catalog),shard);
 for(const p of outputs)mkdirSync(dirname(resolve(p)),{recursive:true});
 writeFileSync(json,JSON.stringify(report,null,2)+'\n');
 writeFileSync(markdown,renderClassification(report));
 console.log('Shadow classification: '+report.scenarioCount+' scenarios; '+report.instanceCount+' observations; '+report.regressionCount+' worsening historical transitions. Existing verdict unchanged.');
} catch(error) {
 console.error('Classification invalid: '+String(error));
 process.exitCode=2;
}
