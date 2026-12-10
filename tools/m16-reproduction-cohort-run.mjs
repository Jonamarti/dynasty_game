/** Explicit, longer #182 lab. Run from repository root with an unused
 * output directory. It does not alter the regular test/CI verdict. */
import {mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
const output=process.argv[2];
if(!output)throw Error('Usage: npm run lab:reproduction -- <new-output-directory>');
const dir=resolve(output);
if(existsSync(dir))throw Error('Choose a new output directory; do not overwrite evidence');
const vite=resolve('node_modules/vite-node/vite-node.mjs');
if(!existsSync(vite))throw Error('Install repository dependencies first (npm ci)');
mkdirSync(dir,{recursive:true});
function run(script,args){
 const r=spawnSync(process.execPath,[script,...args],{stdio:'inherit'});
 if(r.error)throw r.error;
 if(r.status!==0)throw Error('Cohort arm failed: '+script+' '+args.join(' '));
}
for(let i=1;i<=8;i++){
 const seed='m16-family-'+i,arm=join(dir,'reproduction-'+seed);
 mkdirSync(arm);
 for(const variant of ['private-homes','no-roof'])for(const mode of ['clean','observed'])
  run(vite,['tools/m16-182-reproduction-pilot.ts','--',seed,variant,mode,join(arm,variant+'-'+mode+'.json')]);
 run('tools/m16-182-reproduction-compare.mjs',[seed,arm]);
}
run('tools/m16-182-reproduction-cohort.mjs',[dir]);
