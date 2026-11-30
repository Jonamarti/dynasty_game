import { readFileSync,writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const path='src/sim/ai/Brain.ts', original=readFileSync(path,'utf8');
const pairs={
  hydration:["const candidate = count > 0 && !knowsPoisonous(person, itemId)\n        ? hydrationOf(itemId, ctx.world.waterKind !== undefined) : 0;","const candidate = count > 0 ? hydrationOf(itemId, ctx.world.waterKind !== undefined) : 0;"],
  reserve:[".reduce((sum, [id, count]) => sum +\n        (knowsPoisonous(person, id) ? 0 : (ITEMS[id]?.nutrition ?? 0) * count), 0);",".reduce((sum, [id, count]) => sum + (ITEMS[id]?.nutrition ?? 0) * count, 0);"],
  target:["if (action === 'take') {\n            person.targetItemId = found.takeItemId;","if (action === 'take' && found.lampFatStore === building) {\n            person.targetItemId = found.takeItemId;"],
  filter:["withdrawableLarderFood(person, b, ctx.carry, ctx.peopleById, ctx.buildingsById)","b.store.bestFood()"]
};
const variants={noHydration:['hydration'],noReserve:['reserve'],noPersonalPoison:['hydration','reserve'],noFixedTarget:['target'],noFilter:['filter']};
const results={};
try{
 for(const [name,keys] of Object.entries(variants)){
  let text=original;
  for(const key of keys){const [from,to]=pairs[key];if(text.split(from).length!==2)throw Error('Nonunique anchor '+key);text=text.replace(from,to);}
  writeFileSync(path,text);
  const output='variant-'+name+'.json';
  execFileSync('./node_modules/.bin/vite-node',['tools/m16-larder-diagnostic.ts'],{stdio:'inherit',env:{...process.env,DIAG_MODE:'fingerprint',DIAG_OUTPUT:output}});
  results[name]=JSON.parse(readFileSync(output,'utf8')).final;
 }
}finally{writeFileSync(path,original);}
writeFileSync('larder-variants.json',JSON.stringify(results,null,2)+'\n');
console.log('VARIANT_RESULT '+JSON.stringify(results));
