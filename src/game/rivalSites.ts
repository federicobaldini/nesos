// Where a rival builds: on tiles along a grid of streets from its agora (or off it, where the streets cannot reach),
// with the road tiles it must pave to link a new building to the agora, as the player links theirs.
import { BUILDINGS, type BuildingId, type NodeType } from './defs';
import type { Rival } from './rivals';
import { siteError } from './town';
import { DIRS4, tileCoords, tileIndex } from './types';

/** Streets run along every n-th row and column from the agora; the tiles between are for buildings. */
const STREET_SPACING = 5;
/** Paving a tile off the streets counts as this many street tiles, and clearing a tree or rock for a road or a building as many more: roads keep to the streets and the town spares the woods where it can. */
const OFF_STREET = 4;
const CLEARING = 6;

export interface Site {
  x: number;
  y: number;
  /** Road tiles still to pave (trees or rocks on them cleared first), from the town's roads to the site, whose own tree or rock is cleared too. */
  roads: number[];
}

/** Lower is better: how a governor ranks the tiles a building may go on, given what paving the way to each costs. */
export type SiteScore = (x: number, y: number, newRoads: number) => number;

const mod = (v: number) => ((v % STREET_SPACING) + STREET_SPACING) % STREET_SPACING;

export function onStreet(r: Rival, x: number, y: number) {
  return mod(x - r.x) === 0 || mod(y - r.y) === 0;
}

/**
 * The tiles a road could reach from the town's roads, each with what it costs to pave the way there (its linked roads
 * cost nothing, a street tile one, any other tile more, a tree or rock to clear more still) and the tile before it.
 */
function routes(r: Rival) {
  const town = r.town;
  const prev = new Map<number, number>();
  const cost = new Map<number, number>();
  const buckets: number[][] = [];
  const free = (x: number, y: number) => town.isActive(x, y) && !town.buildingAt(x, y) && !r.ruins.has(tileIndex(x, y));
  const step = (x: number, y: number) => (town.isRoad(x, y) ? 0 : (onStreet(r, x, y) ? 1 : OFF_STREET) + (town.nodeAt(x, y) ? CLEARING : 0));
  const reach = (i: number, from: number, c: number) => {
    if (c >= (cost.get(i) ?? Infinity)) return;
    cost.set(i, c);
    prev.set(i, from);
    (buckets[c] ??= []).push(i);
  };
  for (const i of town.network.tiles) if (town.network.isConnected(...tileCoords(i))) reach(i, -1, 0);
  for (const [dx, dy] of DIRS4) if (free(r.x + dx, r.y + dy)) reach(tileIndex(r.x + dx, r.y + dy), -1, step(r.x + dx, r.y + dy));
  for (let c = 0; c < buckets.length; c++)
    for (const i of buckets[c] ?? []) {
      if (cost.get(i) !== c) continue;
      const [x, y] = tileCoords(i);
      for (const [dx, dy] of DIRS4) if (free(x + dx, y + dy)) reach(tileIndex(x + dx, y + dy), i, c + step(x + dx, y + dy));
    }
  return { prev, cost };
}

/** The best tile for a building by `score`, among those its rules allow, next to one a road can reach: off the streets, but for the shore's. */
export function findSite(r: Rival, type: BuildingId, score: SiteScore): Site | null {
  const town = r.town;
  const { prev, cost } = routes(r);
  const shore = BUILDINGS[type].placement === 'coast';
  let best: { x: number; y: number; via: number } | null = null;
  let bestScore = Infinity;
  for (const t of r.landTiles()) {
    if ((!shore && onStreet(r, t.x, t.y)) || r.ruins.has(tileIndex(t.x, t.y))) continue;
    const via = cheapestWay(t.x, t.y, cost);
    if (via < 0) continue;
    const node = town.nodeAt(t.x, t.y);
    const s = score(t.x, t.y, cost.get(via)! + (node ? CLEARING : 0));
    if (s >= bestScore || (node && workedNearby(r, t.x, t.y, node)) || siteError(town, type, t.x, t.y, true)) continue;
    [best, bestScore] = [{ x: t.x, y: t.y, via }, s];
  }
  if (!best) return null;
  const roads: number[] = [];
  for (let i = best.via; i >= 0; i = prev.get(i)!) if (!town.network.tiles.has(i)) roads.push(i);
  return { x: best.x, y: best.y, roads };
}

/** Whether a building next to (x, y) works trees, rocks or veins like the one there: clearing it would cost that building output. */
function workedNearby(r: Rival, x: number, y: number, node: NodeType) {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const b = (dx || dy) && r.town.buildingAt(x + dx, y + dy);
      if (b && BUILDINGS[b.type].needsAdjacent === node) return true;
    }
  return false;
}

/** The reachable tile next to (x, y) cheapest to pave the way to; -1 if none. */
function cheapestWay(x: number, y: number, cost: Map<number, number>) {
  let best = -1;
  for (const [dx, dy] of DIRS4) {
    const i = tileIndex(x + dx, y + dy);
    const c = cost.get(i);
    if (c !== undefined && (best < 0 || c < cost.get(best)!)) best = i;
  }
  return best;
}
