import { describe, expect, it } from 'vitest';
import { IslandFoundingGround } from '../world/IslandFoundingGround.ts';

// "." dry, "~" wadeable, "w" deep water. Even a wadeable channel must
// not connect two founding settlements for the purposes of initial placement.
const rows = [
  'wwwwwwwwww',
  'w....~..ww',
  'w....~..ww',
  'w....www.w',
  'w....www.w',
  'wwwwwwwwww',
];
const cell = (x: number, y: number) => rows[y]?.[x] ?? 'w';
const world = {
  width: rows[0]!.length, height: rows.length,
  isWalkable: (x: number, y: number) => ['.', '~'].includes(cell(x, y)),
  isWater: (x: number, y: number) => cell(x, y) !== '.',
  isFreshShore: (x: number, y: number) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cell(x + dx!, y + dy!) !== '.'),
};

describe('M16 #184 island founding placement', () => {
  it('does not snap a household or person onto a wadeable channel or its far bank', () => {
    const ground = new IslandFoundingGround(world);
    const home = { x: 4, y: 2 };
    expect(world.isWalkable(5, 2)).toBe(true);
    expect(ground.sameDryLand(home, 5, 2)).toBe(false);
    expect(ground.sameDryLand(home, 6, 2)).toBe(false);
    expect(ground.sameDryLand(home, 8, 3)).toBe(false);
    expect(ground.near(home, 5, 2)).toEqual({ x: 4, y: 1 });
    for (const target of [{ x: 6, y: 2 }, { x: 8, y: 3 }, { x: -3, y: -3 }]) {
      const placed = ground.near(home, target.x, target.y);
      expect(world.isWater(placed.x, placed.y)).toBe(false);
      expect(ground.sameDryLand(home, placed.x, placed.y)).toBe(true);
    }
  });

  it('keeps a viable camp but repairs an islet and rejects disconnected footprints', () => {
    const ground = new IslandFoundingGround(world);
    const home = { x: 3, y: 2 };
    expect(ground.selectCamp(home, 10, 8, 5)).toEqual(home);
    const moved = ground.selectCamp({ x: 8, y: 3 }, 10, 8, 5)!;
    expect(ground.sameDryLand(home, moved.x, moved.y)).toBe(true);
    expect(ground.footprintOnCamp(home, 2, 1, 2, 2)).toBe(true);
    expect(ground.footprintOnCamp(home, 4, 1, 3, 2)).toBe(false);
    expect(ground.footprintOnCamp(home, 6, 1, 2, 2)).toBe(false);
  });

  it('does not invent a land position when a map is entirely water', () => {
    const ground = new IslandFoundingGround({ ...world, isWater: () => true });
    expect(ground.selectCamp({ x: 2, y: 2 }, 10, 8, 5)).toBeNull();
  });
});
