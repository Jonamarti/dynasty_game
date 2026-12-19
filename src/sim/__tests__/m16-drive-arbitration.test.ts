import { describe, expect, it } from 'vitest';
import { arbitrationPolicyFor, competingDriveRows } from '../ai/DriveArbitration.ts';
import type { CommitmentDrive } from '../ai/Commitment.ts';
import type { DrivePressures } from '../ai/Drives.ts';

describe('#234 V2: competition among already admitted rows', () => {
  const pressure: DrivePressures = Object.freeze({ hunger:0.36, thirst:0.36, rest:0.98,
    warmth:0.96, company:0, home:0.45, safety:0, comfort:0.5, variety:0.1 });
  const home={id:'go_home',score:4}, shelter={id:'shelter',score:3},
    food={id:'eat',score:2}, food2={id:'eat',score:1.5}, water={id:'drink',score:1},
    care={id:'nurse',score:0.9}, defense={id:'attack',score:0.8},
    unknown={id:'explore',score:0.6}, work={id:'gather',score:0.5};
  const rows=[home,shelter,food,food2,water,care,defense,unknown,work];
  const answers=(drive:CommitmentDrive, action:string):boolean =>
    (drive==='hunger'&&action==='eat')||(drive==='thirst'&&action==='drink')||
    (drive==='warmth'&&action==='shelter')||(drive==='home'&&action==='go_home');
  const protect=(action:string)=>action==='nurse'||action==='attack';
  it('only enables alternative competition when the body-admission experiment applies',()=>{
    for(const mode of ['eligible_union','joint'] as const){
      expect(arbitrationPolicyFor(mode,false)).toBe('dominant');
      expect(arbitrationPolicyFor(mode,true)).toBe(mode);
    }
    expect(arbitrationPolicyFor('dominant',true)).toBe('dominant');
  });
  it('retains weaker legitimate need answers and protected care/defense, without a second pressure multiplier',()=>{
    const result=competingDriveRows('eligible_union',rows,pressure,0.16,answers,protect);
    expect(result.eligible).toEqual(['hunger','thirst','warmth','home']);
    expect(result.pool).toEqual([home,shelter,food,food2,water,care,defense]);
    for(const [i,row] of result.pool.entries())expect(row).toBe(rows[i]);
    expect(result.pool).toBe(result.needPool);
    expect(rows).toHaveLength(9);
  });
  it('joint lets all admitted offers compete, including uncertain or unrelated ones',()=>{
    const result=competingDriveRows('joint',rows,pressure,0.16,answers,protect);
    expect(result.pool).toBe(rows);
    expect(result.needPool).toEqual([home,shelter,food,food2,water,care,defense]);
    expect(result.eligible).not.toContain('rest'); // high pressure, no admitted answer
  });
  it('does not make a food offer answer thirst, invent missing targets or add a new action',()=>{
    const absent=competingDriveRows('eligible_union',[food,work],pressure,0.16,
      (drive,action)=>drive==='hunger'&&action==='eat',protect);
    expect(absent.eligible).toEqual(['hunger']);
    expect(absent.pool).toEqual([food]);
    expect(competingDriveRows('eligible_union',[],pressure,0.16,answers,protect).pool).toEqual([]);
  });
  it('if no eligible need has an answer, retains the old admitted fallback set',()=>{
    const none=[care,unknown,work];
    const result=competingDriveRows('eligible_union',none,pressure,0.16,answers,protect);
    expect(result.eligible).toEqual([]);
    expect(result.pool).toBe(none);
    const below={...pressure,hunger:0.1,thirst:0.1,warmth:0.1,home:0.1};
    expect(competingDriveRows('eligible_union',rows,below,0.16,answers,protect).pool).toBe(rows);
  });
});
