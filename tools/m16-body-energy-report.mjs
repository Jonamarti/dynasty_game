import {writeFileSync} from 'node:fs';
import {createBody,receive,elapse,condition,POLICY} from './m16-body-energy.mjs';
const rows=[];
for(const reserveDays of [1,5,8,12]){
 let state=createBody({reserveDays,hunger:70}),health=100;
 for(let day=1;day<=16&&health>0;day++){
  const r=elapse(state,1);state=r.state;health=Math.max(0,health-r.damage);
  rows.push({case:'fasting',initialDays:reserveDays,day,hunger:state.hunger,
    ...condition(state),deficit:state.debt,damage:r.damage,health});
 }
}
for(const variableExpenditure of [false,true]){
 let state=createBody(),health=100;
 for(let day=1;day<=80&&health>0;day++){
  const season=['spring','summer','autumn','winter'][Math.floor((day-1)/10)%4];
  const intake={spring:16.5,summer:19.8,autumn:19.8,winter:3.3}[season];
  const activity=season==='winter'?'rest':'forage';
  const meal=receive(state,intake),r=elapse(meal.state,1,{activity,variableExpenditure});
  state=r.state;health=Math.max(0,health-r.damage);
  rows.push({case:'seasonal-scripted-intake',variableExpenditure,day,season,intake,activity,
    ...condition(state),deficit:state.debt,damage:r.damage,health,overflow:meal.overflow});
 }
}
writeFileSync('body-energy-lab.json',JSON.stringify({policy:POLICY,rows},null,2)+'\n');
for(const row of rows.filter(r=>r.case==='fasting'?[2,5,8,10,12,16].includes(r.day)||r.health===0:r.day%10===0||r.health===0))
 console.log('BODY_LAB '+JSON.stringify(row));
