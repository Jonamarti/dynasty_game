import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {evaluateMatrixGate,renderMatrixGate} from './matrix-gate-lib.ts';

try {
 const args=process.argv.slice(2).filter(x=>x!=='--');
 const [baseline,actual,details,catalog,json,markdown,...extra]=args;
 if(!baseline||!actual||!details||!catalog||!json||!markdown||
    (extra.length!==0&&(extra.length!==2||extra[0]!=='--shard')))
  throw Error('Usage: matrix:gate <baseline> <actual> <details> <catalog> <json> <md> [--shard part/total]');
 let shard:{part:number;total:number}|undefined;
 if(extra.length){
  const m=/^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(extra[1]!);
  if(!m)throw Error('Invalid shard');
  shard={part:Number(m[1]),total:Number(m[2])};
 }
 const inputs=[baseline,actual,details,catalog],outputs=[json,markdown];
 if(new Set(outputs.map(p=>resolve(p))).size!==2||outputs.some(out=>inputs.some(input=>resolve(input)===resolve(out))))
  throw Error('Distinct report paths required');
 const read=(path:string):unknown=>JSON.parse(readFileSync(path,'utf8'));
 const report=evaluateMatrixGate(read(baseline),read(actual),read(details),read(catalog),shard);
 for(const p of outputs)mkdirSync(dirname(resolve(p)),{recursive:true});
 writeFileSync(json,JSON.stringify(report,null,2)+'\n');
 writeFileSync(markdown,renderMatrixGate(report));
 console.log('Matrix gate '+report.mode+': '+report.status+'; '+report.blocking.length+' blocking; '+report.paused.length+' paused, NOT passed');
 for(const row of report.blocking)console.error('BLOCKING '+row.scenario+'/'+row.id+' '+row.from+' -> '+row.to);
 for(const row of report.paused)console.log('PAUSED '+row.scenario+'/'+row.id+' '+row.from+' -> '+row.to);
 process.exitCode=report.blocking.length?1:0;
}catch(error){
 console.error('Matrix gate invalid: '+String(error));
 process.exitCode=2;
}
