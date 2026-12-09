import type { World } from '../core/World.ts';

type Tile = { x: number; y: number };
type Terrain = Pick<World, 'width' | 'height' | 'isWalkable' | 'isWater' | 'isFreshShore'>;

// Founding offsets are five tiles for a household and another two for its people.
const CAMP_RADIUS = 7;

/**
 * A temporary, founding-only view of the island. Walking regions deliberately
 * include wadeable water: they are right for movement but wrong for deciding
 * where a tribe should already be living before the first tick.
 * No extra RNG, saved state, terrain edits or changes to runtime pathfinding.
 */
export class IslandFoundingGround {
  private readonly component: Int32Array;
  private readonly shoreDistance: Int32Array;
  private readonly sizes: number[] = [];
  private readonly dryCells: number[] = [];
  private largest = 0;

  constructor(private readonly world: Terrain) {
    const n = world.width * world.height;
    const dry = new Uint8Array(n);
    this.component = new Int32Array(n).fill(-1);
    this.shoreDistance = new Int32Array(n).fill(-1);
    const shores: number[] = [];
    for (let i = 0; i < n; i++) {
      const x = i % world.width, y = Math.floor(i / world.width);
      if (!world.isWalkable(x, y) || world.isWater(x, y)) continue;
      dry[i] = 1;
      this.dryCells.push(i);
      if (world.isFreshShore(x, y)) {
        this.shoreDistance[i] = 0;
        shores.push(i);
      }
    }
    for (const start of this.dryCells) {
      if (this.component[start] !== -1) continue;
      const id = this.sizes.length;
      const queue = [start];
      this.component[start] = id;
      for (let head = 0; head < queue.length; head++) {
        this.neighbours(queue[head]!, next => {
          if (!dry[next] || this.component[next] !== -1) return;
          this.component[next] = id;
          queue.push(next);
        });
      }
      this.sizes.push(queue.length);
      this.largest = Math.max(this.largest, queue.length);
    }
    // Distance to a potable shore by dry paths, not across a bay in a straight line.
    for (let head = 0; head < shores.length; head++) {
      const at = shores[head]!;
      this.neighbours(at, next => {
        if (!dry[next] || this.shoreDistance[next] !== -1) return;
        this.shoreDistance[next] = this.shoreDistance[at]! + 1;
        shores.push(next);
      });
    }
  }

  private neighbours(i: number, visit: (next: number) => void): void {
    const w = this.world.width, x = i % w;
    if (x > 0) visit(i - 1);
    if (x + 1 < w) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i + w < this.component.length) visit(i + w);
  }

  private index(x: number, y: number): number {
    if (!Number.isFinite(x) || !Number.isFinite(y) ||
        x < 0 || y < 0 || x >= this.world.width || y >= this.world.height) return -1;
    return Math.floor(y) * this.world.width + Math.floor(x);
  }

  private componentAt(x: number, y: number): number {
    return this.component[this.index(x, y)] ?? -1;
  }

  sameDryLand(anchor: Tile, x: number, y: number): boolean {
    const id = this.componentAt(anchor.x, anchor.y);
    return id !== -1 && id === this.componentAt(x, y);
  }

  private localSpace(x: number, y: number, id: number, wanted: number): boolean {
    let count = 0;
    for (let ty = Math.max(0, y - CAMP_RADIUS); ty <= Math.min(this.world.height - 1, y + CAMP_RADIUS); ty++) {
      for (let tx = Math.max(0, x - CAMP_RADIUS); tx <= Math.min(this.world.width - 1, x + CAMP_RADIUS); tx++) {
        if (this.component[ty * this.world.width + tx] === id && ++count >= wanted) return true;
      }
    }
    return false;
  }

  /**
   * Retain a physically adequate original camp and its RNG history. The
   * original island picker uses a sampled square around the camp, not a
   * maximum dry-path length. A new 20-step cap moved the healthy second camp
   * of pinned seed '1' (23 dry steps, all founders and sites connected).
   * Prefer the shorter dry route only when a camp actually needs repair.
   * Otherwise repair the position deterministically. Small laboratory maps cannot always meet the
   * classic minimum; prefer the largest available dry component in that case.
   * If even that lacks a nearby shore or sufficient local room, return the best
   * dry option, not an unrelated islet. Completely dry-land-free maps return null.
   * Rejecting/regenerating impossible player configurations is a separate UI task.
   */
  selectCamp(preferred: Tile | null, minLand: number, localRoom: number, waterRadius: number): Tile | null {
    if (this.largest === 0) return null;
    const minRegion = Math.min(minLand, this.largest);
    const wantedRoom = Math.min(Math.max(1, localRoom), this.largest);
    const quality = (i: number): number => {
      const id = this.component[i] ?? -1;
      if (id < 0 || this.sizes[id]! < minRegion) return 0;
      const distance = this.shoreDistance[i]!;
      if (distance < 0 || distance > waterRadius) return 1;
      const x = i % this.world.width, y = Math.floor(i / this.world.width);
      return this.localSpace(x, y, id, wantedRoom) ? 3 : 2;
    };
    if (preferred) {
      const i = this.index(preferred.x, preferred.y);
      const id = this.component[i] ?? -1;
      if (id >= 0 && this.sizes[id]! >= minRegion && this.shoreDistance[i]! >= 0 &&
          this.localSpace(preferred.x, preferred.y, id, wantedRoom)) return preferred;
    }
    let best: Tile | null = null, bestQuality = 0, bestDistance = Infinity;
    const px = preferred?.x ?? this.world.width / 2, py = preferred?.y ?? this.world.height / 2;
    for (const i of this.dryCells) {
      const x = i % this.world.width, y = Math.floor(i / this.world.width);
      const distance = (x - px) ** 2 + (y - py) ** 2;
      if (bestQuality === 3 && distance >= bestDistance) continue;
      const q = quality(i);
      if (q === 0 || q < bestQuality || (q === bestQuality && distance >= bestDistance)) continue;
      best = { x, y };
      bestQuality = q;
      bestDistance = distance;
    }
    return best;
  }

  /** The old spiral order, but only on the camp's dry component and near its anchor. */
  near(anchor: Tile, x: number, y: number): Tile {
    const accepts = (tx: number, ty: number) =>
      Math.abs(tx - anchor.x) <= CAMP_RADIUS && Math.abs(ty - anchor.y) <= CAMP_RADIUS &&
      this.sameDryLand(anchor, tx, ty);
    if (accepts(x, y)) return { x, y };
    for (let r = 1; r <= CAMP_RADIUS * 2; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          if (accepts(x + dx, y + dy)) return { x: x + dx, y: y + dy };
        }
      }
    }
    // An anchor returned by selectCamp is itself dry. Never return the raw,
    // possibly underwater coordinate when a family target has no usable tile.
    return { ...anchor };
  }

  footprintOnCamp(anchor: Tile, x: number, y: number, width: number, height: number): boolean {
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        if (!this.sameDryLand(anchor, x + dx, y + dy)) return false;
      }
    }
    return true;
  }
}
