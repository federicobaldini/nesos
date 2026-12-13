// A town's economy, the player's island or a rival's: what the simulation and trade read, and the rules every town
// plays by (prices, housing, food, hauling, placement, technologies, hoplites), so the rivals follow the player's rules.
import { BUILDINGS, COST_GROWTH, CROPS, EDIBLES, HALL_POP, HAUL_MAX_LOSS, NODES, RAID, STAGES, TECHS, TRANSPORT_TIERS, type BuildingId, type Cost, type NodeType, type ResourceId } from './defs';
import type { Happiness } from './happiness';
import type { RoadNetwork } from './roads';
import type { TechBonuses } from './techBonuses';
import type { Trade } from './trade';
import { costEntries, footprint, type Building } from './types';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The hooks through which the gods' boons touch a town's economy: a rival, without a Sanctuary, has neutral ones. */
export interface TownBoons {
  readonly workShare: number;
  readonly freeHaul: boolean;
  readonly stageCostMult: number;
  readonly roadCost: Cost;
  automatons(linked: Building[]): Set<Building>;
  stalled(b: Building): boolean;
  prodMult(b: Building): number;
  outputs(type: BuildingId): Cost | undefined;
  buildCost(type: BuildingId, cost: Cost): Cost;
}

export interface Town {
  stage: number;
  readonly res: Record<ResourceId, number>;
  pop: number;
  /** Share of the food the population needed that it got (0-1). */
  fed: number;
  workersFree: number;
  /** Smoothed net change per second. */
  readonly rates: Record<ResourceId, number>;
  readonly buildings: Building[];
  readonly techs: ReadonlySet<string>;
  readonly bonuses: TechBonuses;
  readonly boons: TownBoons;
  readonly network: RoadNetwork;
  readonly trade: Trade;
  readonly happiness: Happiness;
  /** A feast is on: everyone is happy and buildings make more. */
  readonly feasting: boolean;
  /** Happiness added to every cottage, in percent, whatever stands around it. */
  readonly cheer: number;
  isActive(x: number, y: number): boolean;
  isCoast(x: number, y: number): boolean;
  /** Land tile next to water linked to the open sea. */
  touchesSea(x: number, y: number): boolean;
  nodeAt(x: number, y: number): NodeType | null;
  isRoad(x: number, y: number): boolean;
  buildingAt(x: number, y: number): Building | undefined;
  adjacentNodes(x: number, y: number, type: NodeType): number;
  isLinked(b: { x: number; y: number; type: BuildingId }): boolean;
}

export function canAfford(town: Town, c: Cost) {
  return costEntries(c).every(([r, v]) => town.res[r] >= v);
}
export function pay(town: Town, c: Cost) {
  for (const [r, v] of costEntries(c)) town.res[r] -= v;
}

export function countOf(town: Town, type: BuildingId) {
  return town.buildings.filter((b) => b.type === type).length;
}

/** Price of the next building of a type: dearer with each one the town built (not those taken with an island). */
export function costOf(town: Town, type: BuildingId, countOffset = 0): Cost {
  const own = town.buildings.filter((b) => b.type === type && !b.annexed).length;
  const k = COST_GROWTH ** Math.max(0, own + countOffset) * town.bonuses.buildCostMult;
  const out: Cost = {};
  for (const [r, v] of costEntries(BUILDINGS[type].cost)) out[r] = Math.ceil(v * k);
  return town.boons.buildCost(type, out);
}

/** Price of the next stage, if there is one. */
export function stageCost(town: Town): Cost | null {
  const c = STAGES[town.stage].cost;
  if (!c) return null;
  const k = town.boons.stageCostMult;
  const out: Cost = {};
  for (const [r, v] of costEntries(c)) out[r] = Math.ceil(v * k);
  return out;
}

/** People the Agora and the linked houses have room for. */
export function popCap(town: Town) {
  let cap = HALL_POP[town.stage];
  for (const b of town.buildings) if (b.status !== 'noRoad' && BUILDINGS[b.type].popCap) cap += BUILDINGS[b.type].popCap! + town.bonuses.housingBonus;
  return cap;
}

/** All edible goods together. */
export function foodStock(town: Town) {
  return EDIBLES.reduce((n, r) => n + town.res[r], 0);
}

/** What a type of building makes each second at full work: its own goods, and those boons and discoveries add. */
export function outputsOf(town: Town, type: BuildingId): Cost {
  const out: Cost = { ...town.boons.outputs(type) };
  for (const [r, v] of costEntries(town.bonuses.byproducts(type))) out[r] = (out[r] ?? 0) + v;
  return out;
}

/** Whether a crop has a different crop beside it. */
export function hasCompanion(town: Town, { type, x, y }: Pick<Building, 'type' | 'x' | 'y'>) {
  return SIDES.some(([dx, dy]) => {
    const other = town.buildingAt(x + dx, y + dy)?.type;
    return !!other && other !== type && CROPS.has(other);
  });
}

/** Share of a building's output lost on the way to the depot. */
export function haulLoss(town: Town, b: Building) {
  if (b.haul < 0 || town.boons.freeHaul) return 0;
  const extra = Math.max(0, b.haul - town.bonuses.haulFreeTiles);
  return Math.min(HAUL_MAX_LOSS, extra * TRANSPORT_TIERS[town.bonuses.transportTier].lossPerTile);
}

/** Why a building cannot go on a tile, or null if it can. */
export function placementError(town: Town, type: BuildingId, x: number, y: number): string | null {
  return siteError(town, type, x, y) ?? (canAfford(town, costOf(town, type)) ? null : 'Not enough resources');
}

/** Why a building cannot go on a tile, whatever the town can afford; null if it can. With `clearing`, a tree or rock there will be cleared first. */
export function siteError(town: Town, type: BuildingId, x: number, y: number, clearing = false): string | null {
  const def = BUILDINGS[type];
  if (town.stage < def.stage) return 'Locked';
  const site = footprint(type, x, y);
  if (!site.every(([tx, ty]) => town.isActive(tx, ty))) return def.size ? `Needs ${def.size} × ${def.size} tiles of land` : 'Not on the island';
  if (site.some(([tx, ty]) => (!clearing && town.nodeAt(tx, ty)) || town.buildingAt(tx, ty) || town.isRoad(tx, ty))) return def.size ? `Clear ${def.size} × ${def.size} tiles first` : 'Tile is occupied';
  if (def.placement === 'grass' && town.isCoast(x, y) && !town.bonuses.sandFarms) return 'Needs grass, not sand';
  if (def.placement === 'coast' && !town.isCoast(x, y)) return 'Must be built on the coast';
  if (def.openSea && !town.touchesSea(x, y)) return 'Must face the open sea, not a lake';
  if (def.needsAdjacent && town.adjacentNodes(x, y, def.needsAdjacent) === 0) return `Needs ${NODES[def.needsAdjacent].plural} nearby`;
  if (def.maxCount && countOf(town, type) >= def.maxCount) return 'You can only build one';
  return null;
}

/** Why a road cannot go on a tile, or null if it can. */
export function roadError(town: Town, x: number, y: number): string | null {
  if (!town.isActive(x, y)) return 'Not on the island';
  if (town.isRoad(x, y)) return 'Already a road';
  if (town.nodeAt(x, y) || town.buildingAt(x, y)) return 'Tile is occupied';
  if (!canAfford(town, town.boons.roadCost)) return 'Not enough marble';
  return null;
}

export type TechState = 'done' | 'closed' | 'available' | 'locked';

const techDef = (id: string) => TECHS.find((t) => t.id === id)!;

/** Whether a discovery is open to a town; 'closed' when it chose the twin. */
export function techState(town: Town, id: string): TechState {
  if (town.techs.has(id)) return 'done';
  const tech = techDef(id);
  if (tech.twin && town.techs.has(tech.twin)) return 'closed';
  const met = (r: string) => town.techs.has(r) || town.techs.has(techDef(r).twin ?? '');
  if (town.stage < tech.stage || !tech.requires.every(met)) return 'locked';
  return 'available';
}

/**
 * Hoplites on duty in the barracks, the strength of each (those short of bread fight weaker),
 * and the places the barracks have for them.
 */
export function barracksMen(town: Town) {
  let count = 0;
  let power = 0;
  let places = 0;
  for (const b of town.buildings) {
    if (b.type !== 'barracks') continue;
    places += BUILDINGS.barracks.workers;
    if (!b.assigned) continue;
    count += b.assigned;
    power += b.assigned * (b.status === 'noInput' ? RAID.hungryStrength : 1);
  }
  const strength = count ? (power / count) * town.bonuses.soldierStrength : 0;
  return { count, strength, places };
}
