import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(arm,mode)=>JSON.parse(readFileSync('evidence/'+arm+'-'+mode+'/poison-route-report.json','utf8')).summary;
for(const arm of ['control','candidate']){
 const clean=read(arm,'clean'),observed=read(arm,'observed');
 assert.equal(clean.reportSha256,observed.reportSha256,arm+': observer changed normalized full harness report');
 assert.equal(clean.wise,observed.wise,arm+': observed known intake differs');
 assert.equal(clean.unwise,observed.unwise,arm+': observed unlearned intake differs');
 if(arm==='candidate'){
  assert.equal(clean.wise,1,'original candidate known-poison count did not reproduce');
  assert.equal(clean.unwise,67,'original candidate unlearned-poison count did not reproduce');
 }
 const logs=readFileSync('evidence/'+arm+'-observed/poison-route.log','utf8').split(/\r?\n/);
 let scenario='',rows=[];
 for(const line of logs){
  if(line.startsWith('TRACE_SCENARIO '))scenario=line.slice('TRACE_SCENARIO '.length);
  if(scenario==='generations'&&line.startsWith('KNOWN_POISON_ROUTE '))rows.push(JSON.parse(line.slice('KNOWN_POISON_ROUTE '.length)));
 }
 assert.equal(rows.length,clean.wise,arm+': trace does not cover every counted knowledgeable intake');
 console.log('VERIFIED_ROUTE '+JSON.stringify({arm,summary:clean,rows}));
}
