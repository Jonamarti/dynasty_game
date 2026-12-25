import {describe, expect, it} from 'vitest';
import {SpatialHash} from '../core/SpatialHash.ts';

const ringOrder = [
  '0,0',
  '-1,-1','0,-1','1,-1','-1,0','1,0','-1,1','0,1','1,1',
  '-2,-2','-1,-2','0,-2','1,-2','2,-2','-2,-1','2,-1','-2,0','2,0',
  '-2,1','2,1','-2,2','-1,2','0,2','1,2','2,2',
];
const points = ringOrder.map(id => {
  const [x,y] = id.split(',').map(Number);
  return {id,x:x!+.5,y:y!+.5};
});

describe('SpatialHash perimeter order', () => {
  it('visits each occupied ring cell once in row-major order, even when every predicate refuses', () => {
    const h = new SpatialHash<typeof points[number]>(1);
    h.rebuild([...points].reverse());
    const seen: string[]=[];
    expect(h.findNearest(.5,.5,10,p=>{seen.push(p.id);return false;})).toBeNull();
    expect(seen).toEqual(ringOrder);
    const a:string[]=[],b:string[]=[];
    expect(h.findNearestMany(.5,.5,10,[p=>{a.push(p.id);return false;},p=>{b.push(p.id);return false;}])).toEqual([null,null]);
    expect(a).toEqual(ringOrder);expect(b).toEqual(ringOrder);
  });
  it('preserves insertion-order ties and the strict radius exclusion', () => {
    const h = new SpatialHash<typeof points[number]>(1);
    const left=points.find(p=>p.id==='-1,0')!;
    const right=points.find(p=>p.id==='1,0')!;
    const same={...left,id:'duplicate-left'};
    h.rebuild([right,left,same]);
    expect(h.findNearest(.5,.5,1)).toBeNull();
    expect(h.findNearestMany(.5,.5,1,[()=>true])).toEqual([null]);
    expect(h.findNearest(.5,.5,1.1)).toBe(left);
    expect(h.findNearestMany(.5,.5,1.1,[()=>true])[0]).toBe(left);
  });
});
