import {writeFileSync} from 'node:fs';
import {advanceThermal} from './m16-thermal-prototype.mjs';
const cases=[
 {id:'mild-warm-up',initial:{discomfort:50,coreDebt:0},env:{temperature:-1,insulation:.85,heat:.6},ticks:12},
 {id:'severe-warm-up',initial:{discomfort:90,coreDebt:60},env:{temperature:-1,insulation:.85,heat:.6},ticks:120},
 {id:'cold-fed',initial:{discomfort:0,coreDebt:0},env:{temperature:-.7},ticks:60},
 {id:'cold-energy-depleted',initial:{discomfort:0,coreDebt:0},env:{temperature:-.7,fuelFraction:.1},ticks:60}
];
const reports=[];
for(const c of cases){let s=c.initial,firstComfort=null,coreRecovered=null;const rows=[];
 for(let tick=1;tick<=c.ticks;tick++){
  const r=advanceThermal(s,c.env);s=r.state;rows.push({tick,...r});
  if(firstComfort===null&&r.comfortableEnough)firstComfort=tick;
  if(coreRecovered===null&&s.coreDebt===0)coreRecovered=tick;
 }
 reports.push({...c,firstComfort,coreRecovered,rows});console.log('THERMAL_PROTOTYPE '+JSON.stringify({id:c.id,firstComfort,coreRecovered,last:rows.at(-1)}));
}
writeFileSync('thermal-prototype.json',JSON.stringify(reports,null,2));
