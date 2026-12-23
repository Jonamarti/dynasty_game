import type { Building } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import type { SpatialHash } from './SpatialHash.ts';
import { torchInHand } from './Torch.ts';
import { FAT_LAMP_RADIUS, FAT_LAMP_STRENGTH } from './FatLamp.ts';
import { houseInteriorContains } from '../world/HouseInterior.ts';

/** A measured source, independent of presentation and of any observer's knowledge. */
export interface LightSource { readonly x: number; readonly y: number; readonly radius: number; readonly strength: number }
export const HEARTH_LIGHT_RADIUS = 4;
export const TORCH_LIGHT_RADIUS = 4;

/** Continuous work floor, avoiding a discontinuous sunset gate. */
export function lightFactor(light: number, floor: number): number {
  return floor + (1 - floor) * Math.max(0, Math.min(1, light));
}

/** A completed camp hearth or built indoor fireplace is a physical fire. */
export function hearthLight(building: Building): LightSource | null {
  return building.complete && !building.ruined &&
    (building.def.id === 'hearth' || building.def.id === 'fireplace')
    ? { x: building.centerX, y: building.centerY, radius: HEARTH_LIGHT_RADIUS, strength: 1 }
    : null;
}

/** A fueled indoor lamp emits light only; it never warms people or counts as fire. */
export function fatLampLight(building: Building): LightSource | null {
  return building.complete && !building.ruined && building.def.id === 'fat_lamp' &&
    building.hostId !== null && building.fuelRemaining > 0
    ? { x: building.centerX, y: building.centerY, radius: FAT_LAMP_RADIUS, strength: FAT_LAMP_STRENGTH }
    : null;
}

/** Hosted fires and lamps illuminate only their finished room; their radius does not pass through a wall. */
export function hostedRoomContains(
  buildings: SpatialHash<Building>, source: Building, x: number, y: number,
): boolean {
  if (source.hostId === null) return true;
  // A house is at most eight tiles wide today. Search beyond one hash cell so
  // furniture near its center can resolve the host dwelling by ID.
  const host = buildings.queryRadius(source.centerX, source.centerY, buildings.cellSize + 8)
    .find(candidate => candidate.id === source.hostId);
  // Ruined homes have no standing walls, so their furniture's radius behaves
  // like an outdoor source again.
  if (!host || !host.complete || host.ruined || !host.def.interior) return true;
  return houseInteriorContains(host, x, y);
}

/** Physical fire for ignition and smoking; daylight and torches cannot replace it. */
export function hearthNear(buildings: SpatialHash<Building>, x: number, y: number, radius: number): boolean {
  return buildings.queryRadius(x, y, radius + 1).some(building =>
    hearthLight(building) !== null && Math.hypot(building.centerX - x, building.centerY - y) <= radius &&
    hostedRoomContains(buildings, building, x, y));
}

/** A lit torch is carried by its person, so its position follows the spatial hash. */
export function torchLight(person: Person): LightSource | null {
  if (!person.alive) return null;
  return torchInHand(person)
    ? { x: person.x, y: person.y, radius: TORCH_LIGHT_RADIUS, strength: 1 }
    : null;
}

/** Linear falloff; overlapping lights never add up to brighter than daylight. */
export function sourceLightAt(source: LightSource, x: number, y: number): number {
  if (source.radius <= 0) return 0;
  return Math.max(0, Math.min(1, source.strength)) *
    Math.max(0, 1 - Math.hypot(source.x - x, source.y - y) / source.radius);
}

/** Nearby sources come from the same spatial index as the simulation's buildings. */
export function lightAt(
  x: number, y: number, daylight: number,
  buildings: SpatialHash<Building>, people?: SpatialHash<Person>,
): number {
  let light = Math.max(0, Math.min(1, daylight));
  // Hearths are one tile; the extra tile covers an index anchored on its origin.
  for (const building of buildings.queryRadius(x, y, Math.max(HEARTH_LIGHT_RADIUS, FAT_LAMP_RADIUS) + 1)) {
    const source = hearthLight(building) ?? fatLampLight(building);
    if (source && hostedRoomContains(buildings, building, x, y)) {
      light = Math.max(light, sourceLightAt(source, x, y));
    }
  }
  if (people) for (const person of people.queryRadius(x, y, TORCH_LIGHT_RADIUS + 1)) {
    const source = torchLight(person);
    if (source) light = Math.max(light, sourceLightAt(source, x, y));
  }
  return light;
}
