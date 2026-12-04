/**
 * LAB ONLY: compare two ways to value an already available food action.
 * The existing yield:* beliefs remain carried nominal nutrition. A separate
 * bounded three-key memory estimates personal food return (carried nominal
 * nutrition + immediate, observed hunger relief at the source). This is
 * neither gross extraction nor the net value of eating the carried food.
 * No sharing, persistence or use by the normal engine; experiment only.
 */
import type {Person} from '../entities/Person.ts';
import {expectationRatio,YIELD_INSTINCT} from './Beliefs.ts';
import {curiosityNeed} from './Temperament.ts';

export const PURPOSE_SPLIT=__SPLIT__;
export const CONFIDENCE_WEIGHTED=__CONFIDENCE__;
type Key='yield:forage'|'yield:fish'|'yield:pick';
type Estimate={value:number;confidence:number};
type Memory={attemptKey:Key|null;relief:number;estimates:Partial<Record<Key,Estimate>>};
const data=new WeakMap<Person,Memory>();
function foodKey(key:string|null):key is Key{
  return key==='yield:forage'||key==='yield:fish'||key==='yield:pick';
}
function state(p:Person):Memory{
  let m=data.get(p);
  if(!m){m={attemptKey:null,relief:0,estimates:{}};data.set(p,m);}
  return m;
}
export function netSourceRelief(before:number,after:number):number{
  return Number.isFinite(before)&&Number.isFinite(after)?Math.max(0,before-after):0;
}
export function recordSourceMeal(p:Person,before:number,after:number):void{
  if(!PURPOSE_SPLIT||!foodKey(p.yieldKey))return;
  const m=state(p);
  if(m.attemptKey!==p.yieldKey){m.attemptKey=p.yieldKey;m.relief=0;}
  m.relief+=netSourceRelief(before,after);
}
/** Same threshold and learning rate as the existing carried belief. */
export function finishPersonalEvidence(p:Person):void{
  if(!PURPOSE_SPLIT)return;
  const key=p.yieldKey;
  const old=data.get(p);
  if(foodKey(key)&&p.actionTicks>=20){
    const m=old??state(p);
    const relief=m.attemptKey===key?m.relief:0;
    const value=(p.yieldNutrition+relief)/p.actionTicks*100;
    const alpha=Math.min(1,0.3*(1.5-p.traits.tradition));
    if(Number.isFinite(value)&&Number.isFinite(alpha)&&alpha>0){
      const prior=m.estimates[key];
      m.estimates[key]=prior?{
        value:prior.value+(value-prior.value)*alpha,
        confidence:Math.min(1,prior.confidence+alpha*(1-prior.confidence))
      }:{value,confidence:alpha};
    }
  }
  if(old){old.attemptKey=null;old.relief=0;}
  else if(data.has(p)){const m=data.get(p)!;m.attemptKey=null;m.relief=0;}
}
export function personalEvidenceSnapshot(p:Person){
  const m=data.get(p);
  return m?{attemptKey:m.attemptKey,relief:m.relief,
    estimates:Object.fromEntries(Object.entries(m.estimates).map(([k,b])=>[k,{...b}]))}:null;
}
/** Blend the *bounded* ratio to neutral, not an unbounded outlier. */
export function boundedFoodRatio(value:number,confidence:number,baseline:number,curiosity:number,weighted:boolean):number{
  const c=Math.max(0,Math.min(1,confidence));
  const measured=c>0&&Number.isFinite(value)?Math.max(0.5,Math.min(2,value/baseline)):1;
  return (weighted?1+c*(measured-1):measured)+curiosity*0.15*(1-c);
}
/** Equivalent to the existing common multiplier when both estimates agree. */
export function combineFoodRatios(own:number,family:number,stock:number,personal:number,provision:number):number{
  if(personal===provision||own===0)return provision;
  const base=Math.max(own,family)+stock;
  return base>0?(Math.max(own*personal,family*provision)+stock*provision)/base:1;
}
export function experimentalFoodRatio(p:Person,key:Key,own:number,family:number,stock:number):number{
  if(!PURPOSE_SPLIT&&!CONFIDENCE_WEIGHTED)return expectationRatio(p,key);
  const baseline=YIELD_INSTINCT[key]!;
  const curiosity=curiosityNeed(p);
  const carried=p.beliefs.expect(key);
  const provision=CONFIDENCE_WEIGHTED
    ?boundedFoodRatio(carried.value,carried.confidence,baseline,curiosity,true)
    :expectationRatio(p,key);
  if(!PURPOSE_SPLIT)return provision;
  const learned=data.get(p)?.estimates[key];
  const personal=boundedFoodRatio(learned?.value??0,learned?.confidence??0,baseline,curiosity,CONFIDENCE_WEIGHTED);
  return combineFoodRatios(own,family,stock,personal,provision);
}
