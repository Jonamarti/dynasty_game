import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [dir,name]=process.argv.slice(2);
const arms=['control','entry','intake','both'];
const read=(arm,mode)=>JSON.parse(readFileSync(join(dir,arm+'-'+mode+'.json'),'utf8'));
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
const control=read('control','observed');
const summary=[];
for(const arm of arms){
 const c=read(arm,'clean'),o=read(arm,'observed');
 assert.equal(c.initial,control.initial,arm+' common initial');
 assert.equal(o.initial,c.initial,arm+' initial parity');
 assert.equal(o.focus,c.focus,arm+' focus');
 assert.equal(o.final,c.final,arm+' final checkpoint parity');
 assert.equal(canonical(o.report),canonical(c.report),arm+' non-performance report parity');
 const left=control.choices,right=o.choices;
 let i=0;
 while(i<left.length&&i<right.length&&canonical(left[i])===canonical(right[i]))i++;
 const first=i===left.length&&i===right.length?null:{index:i,control:left[i]??null,candidate:right[i]??null};
 const statuses=new Map(control.report.checks.map(c=>[c.id,c.skipped?'na':c.ok?'passed':'failed']));
 const differences=o.report.checks.flatMap(c=>{
  const before=statuses.get(c.id),after=c.skipped?'na':c.ok?'passed':'failed';
  return before===after?[]:[{id:c.id,before,after,detail:c.detail}];
 });
 const last=o.report.samples.at(-1);
 summary.push({arm,parity:true,final:o.final,firstDecisionDifference:first,counts:o.counts,
  last:{population:last.population,avgHunger:last.avgHunger,avgThirst:last.avgThirst,avgCold:last.avgCold,avgHealth:last.avgHealth},
  checksChanged:differences});
}
writeFileSync(join(dir,'summary.json'),JSON.stringify({name,summary},null,2)+'\n');
console.log(JSON.stringify({name,summary}));
