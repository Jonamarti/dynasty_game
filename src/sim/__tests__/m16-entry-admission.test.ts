import { describe, expect, it } from 'vitest';
import { admitBodyRows, assessBodyEntry, bodyAdmissionApplies } from '../ai/EntryAdmission.ts';

describe('#234 V1: opt-in admission before the existing utility selector', () => {
  const adult={isChild:false,isPlayer:false,order:null};
  it('only enforces for unrestricted autonomous adults in the opt-in lab', () => {
    expect(bodyAdmissionApplies('body_gate',adult,false)).toBe(true);
    expect(bodyAdmissionApplies('legacy',adult,false)).toBe(false);
    expect(bodyAdmissionApplies('body_gate',adult,true)).toBe(false);
    expect(bodyAdmissionApplies('body_gate',{...adult,isChild:true},false)).toBe(false);
    expect(bodyAdmissionApplies('body_gate',{...adult,isPlayer:true},false)).toBe(false);
    expect(bodyAdmissionApplies('body_gate',{...adult,order:'rest'},false)).toBe(false);
  });
  it('keeps exact original rows, scores, order and duplicate targets except an enforced body refusal', () => {
    const sleep={id:'sleep',score:15}, rest={id:'rest',score:8}, home={id:'go_home',score:3},
      meal1={id:'eat',score:2}, meal2={id:'eat',score:1.5}, water={id:'drink',score:1},
      care={id:'nurse',score:0.9}, defense={id:'flee',score:0.8};
    const rows=[sleep,rest,home,meal1,meal2,water,care,defense];
    const needs=Object.freeze({hunger:60,thirst:60,fatigue:99});
    const shadow=assessBodyEntry(rows,needs,false,true,0,20,false);
    expect(shadow.map(g=>[g.action,g.mode,g.status,g.reason])).toEqual([
      ['sleep','shadow','rule_refused','thirsty'],['rest','shadow','rule_refused','thirsty']]);
    expect(admitBodyRows(rows,shadow)).toBe(rows);
    const enforced=assessBodyEntry(rows,needs,false,true,0,20,true);
    const admitted=admitBodyRows(rows,enforced);
    expect(admitted).toEqual([home,meal1,meal2,water,care,defense]);
    for (const [i,row] of admitted.entries()) expect(row).toBe(rows[i+2]);
    expect(rows[0]).toBe(sleep);
  });
  it('reopens the same action immediately when the body changes, no cooldown or priority', () => {
    const rows=[{id:'sleep',score:3},{id:'rest',score:2},{id:'eat',score:1}];
    const blocked=assessBodyEntry(rows,{hunger:51,thirst:45,fatigue:90},false,true,0,20,true);
    expect(admitBodyRows(rows,blocked)).toEqual([rows[2]]);
    const clear=assessBodyEntry(rows,{hunger:50,thirst:45,fatigue:90},false,true,0,20,true);
    expect(clear.every(g=>g.status==='admissible')).toBe(true);
    expect(admitBodyRows(rows,clear)).toBe(rows);
  });
  it('does not fabricate a fallback or treat unknown routes, unassessed actions or an empty row list as impossible', () => {
    const rows=[{id:'drink',score:4},{id:'shelter',score:3},{id:'wander',score:1}];
    expect(assessBodyEntry(rows,{hunger:80,thirst:80,fatigue:99},false,true,0,20,true)).toEqual([]);
    expect(admitBodyRows(rows,[])).toBe(rows);
    const only=[{id:'sleep',score:5}];
    const checks=assessBodyEntry(only,{hunger:80,thirst:80,fatigue:99},false,true,0,20,true);
    expect(admitBodyRows(only,checks)).toEqual([]);
    expect(admitBodyRows([],checks)).toEqual([]);
  });
  it('retains the circadian body contract instead of a second fatigue threshold', () => {
    const rows=[{id:'sleep',score:3},{id:'rest',score:2}];
    const needs={hunger:0,thirst:0,fatigue:0};
    const midnight=assessBodyEntry(rows,needs,false,true,0,20,true);
    expect(admitBodyRows(rows,midnight)).toBe(rows);
    const noon=assessBodyEntry(rows,needs,false,true,0.5,20,true);
    expect(admitBodyRows(rows,noon)).toEqual([]);
  });
});

it('isolates thirst while leaving hunger and zero sleep debt observable only', () => {
  const rows = [{ id: 'sleep', score: 2 }, { id: 'rest', score: 1 }, { id: 'drink', score: 0.5 }];
  const assess = (needs: { hunger: number; thirst: number; fatigue: number }) =>
    assessBodyEntry(rows, needs, false, false, 0.5, 0, true, 'thirsty');
  expect(admitBodyRows(rows, assess({ hunger: 70, thirst: 46, fatigue: 95 }))).toEqual([rows[2]]);
  expect(admitBodyRows(rows, assess({ hunger: 70, thirst: 45, fatigue: 95 }))).toBe(rows);
  expect(admitBodyRows(rows, assess({ hunger: 0, thirst: 45, fatigue: 0 }))).toBe(rows);
  expect(admitBodyRows(rows, assess({ hunger: 0, thirst: 20, fatigue: 95 }))).toBe(rows);
  const adult = { isChild: false, isPlayer: false, order: null };
  expect(bodyAdmissionApplies('thirst_gate', adult, false)).toBe(true);
  expect(bodyAdmissionApplies('thirst_gate', adult, true)).toBe(false);
  expect(bodyAdmissionApplies('thirst_gate', { ...adult, isChild: true }, false)).toBe(false);
  expect(bodyAdmissionApplies('thirst_gate', { ...adult, isPlayer: true }, false)).toBe(false);
  expect(bodyAdmissionApplies('thirst_gate', { ...adult, order: 'sleep' }, false)).toBe(false);
});
