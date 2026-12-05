import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const names=['century','millers'];
const expected={century:'d56a1d79301f904499a80f32ce5da8f247be69cda4187730775a113da285f19e',millers:'40eea8fa801398df1505ce1caf07aeeeb204a00bee886f6de15a244043728cd8'};
const read=(arm,mode)=>JSON.parse(readFileSync('evidence/'+arm+'-'+mode+'/poison-route-report.json','utf8'));
const records=[];
for(const arm of ['control','candidate']){
  const clean=read(arm,'clean'),observed=read(arm,'observed');
  assert.deepEqual(clean.map(r=>r.summary.scenario),names);
  assert.deepEqual(observed.map(r=>r.summary.scenario),names);
  const logs=readFileSync('evidence/'+arm+'-observed/poison-route.log','utf8').split(/\r?\n/);
  const byName=new Map(names.map(name=>[name,{choices:[],encounters:[],poison:[],filtered:[]}]));
  let scenario='';
  for(const l of logs){
    if(l.startsWith('TRACE_SCENARIO '))scenario=l.slice('TRACE_SCENARIO '.length);
    if(!byName.has(scenario))continue;
    for(const [prefix,key] of [['CARE_CHOICE ','choices'],['CARE_ENCOUNTER ','encounters'],['KNOWN_POISON_ROUTE ','poison'],['FEEDING_OFFER ','filtered']]){
      if(l.startsWith(prefix))byName.get(scenario)[key].push(JSON.parse(l.slice(prefix.length)));
    }
  }
  for(const name of names){
    const c=clean.find(r=>r.summary.scenario===name).summary;
    const o=observed.find(r=>r.summary.scenario===name).summary;
    assert.equal(c.arm,arm);assert.equal(o.arm,arm);
    assert.equal(c.mode,'clean');assert.equal(o.mode,'observed');
    assert.equal(c.reportSha256,o.reportSha256,'observer changed full normalized report: '+arm+'/'+name);
    if(arm==='control')assert.equal(c.reportSha256,expected[name],'control must reproduce verified #88+#160');
    const {choices,encounters,poison,filtered}=byName.get(name);
    assert(choices.length>0&&encounters.length>0,'care mechanism not exercised');
    assert.equal(poison.length,c.wise);
    assert(poison.every(row=>row.amount>0));
    const directPoisonMeals=poison.filter(row=>row.stack.some(line=>line.includes('ActionSystem.doGive'))).length;
    assert.equal(directPoisonMeals,0,'recipient correction must remain effective');
    const falseChoices=choices.filter(row=>!row.accepts).length;
    if(arm==='candidate')assert.equal(falseChoices,0,'care choice without donor ration');
    const result={arm,scenario:name,summary:c,choices:choices.length,falseChoices,
      choicesByAction:Object.fromEntries(['feed','give','bring_food'].map(id=>[id,choices.filter(row=>row.action===id).length])),
      completedEncounters:encounters.length,directEncounters:encounters.filter(row=>row.direct).length,
      chosenRation:encounters.filter(row=>row.chosen!==null).length,
      noRation:encounters.filter(row=>row.chosen===null).length,
      noDonorRation:encounters.filter(row=>!row.donorAccepts).length,
      rejectedAtEncounter:encounters.filter(row=>row.donorAccepts&&row.chosen===null).length,
      knownRecipientPoisonOnly:filtered.filter(row=>row.chosen===null&&row.stock.length>0&&row.stock.every(([id])=>id==='toxic_berries')).length,
      directPoisonMeals};
    records.push(result);
    console.log('CARE_RATION_PROOF '+JSON.stringify(result));
  }
}
writeFileSync('care-rations-proof.json',JSON.stringify(records,null,2)+'\n');
console.log('Exact normalized report parity verified. Decisions are not meals; chosen rations do not prove final transfer. No survival threshold or historical reference changed.');
