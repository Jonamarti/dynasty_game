import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function read(arm){
 const dir='evidence/'+arm;
 const summary=JSON.parse(readFileSync(dir+'/poison-route-report.json','utf8')).summary;
 const rows={scores:[],commits:[],meals:[]};
 let scenario='';
 for(const line of readFileSync(dir+'/poison-route.log','utf8').split(/\r?\n/)){
   if(line.startsWith('TRACE_SCENARIO '))scenario=line.slice('TRACE_SCENARIO '.length);
   if(scenario!=='generations')continue;
   for(const [key,prefix] of [['scores','ACTOR10_FOOD_SCORE '],['commits','ACTOR10_EAT_COMMIT '],['meals','KNOWN_POISON_ROUTE ']]){
     if(line.startsWith(prefix))rows[key].push(JSON.parse(line.slice(prefix.length)));
   }
 }
 assert.equal(rows.meals.length,summary.wise,arm+': incomplete actual meal coverage');
 return {summary,rows};
}
const original=read('original'),overlay=read('hydration-overlay');
assert.equal(original.summary.reportSha256,'1654a7440931bbcd3cf811380cc4b2b835560f4361f9786d5a598846726a2dc3','added decision tracing changed the already verified historical report');
assert.equal(original.summary.wise,1);
const event=original.rows.meals.find(x=>x.actorId===10&&x.tick===33774);
assert(event,'original target meal missing');
const priorCommit=original.rows.commits.filter(x=>x.tick<=event.tick&&x.target==='toxic_berries').at(-1)??null;
const priorScores=original.rows.scores.filter(x=>x.tick<=event.tick).slice(-8);
console.log('ORIGINAL_KNOWN_MEAL '+JSON.stringify({event,priorCommit,priorScores}));
console.log('HYDRATION_OVERLAY_RESULT '+JSON.stringify({
  original:original.summary,overlay:overlay.summary,
  overlayKnownMeals:overlay.rows.meals,
  overlayNearOriginalTick:overlay.rows.scores.filter(x=>Math.abs(x.tick-event.tick)<=30).slice(-15),
  originalScoreCount:original.rows.scores.length,overlayScoreCount:overlay.rows.scores.length,
}));
console.log('NOTE: overlay changes can shift history before the meal; absence alone is not proof of the original decision mechanism.');
