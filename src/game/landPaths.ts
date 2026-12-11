// Ways across the land for armies on foot: never over water, around woods, rocks and buildings where they can, keeping to the roads.
import type { Game } from './game';
import { SIZE, type Point } from './island';
import { tileIndex } from './types';

/**
 * Cost of crossing one tile: roads are quickest, open ground slower. Woods, rocks and buildings are not walls
 * (the border is often wooded all along), only so slow that armies go round them whenever there is a way.
 */
const ROAD_COST = 1;
const GROUND_COST = 1.6;
const NODE_COST = 6;
const BUILDING_COST = 10;
const DIAGONAL = Math.SQRT2;
/** Searches give up past this many tiles, falling back on a straight line. */
const MAX_VISITED = 6000;
const STEPS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, DIAGONAL],
  [1, -1, DIAGONAL],
  [-1, 1, DIAGONAL],
  [-1, -1, DIAGONAL],
];

// Buffers reused by every search: the map is small and paths are worked out a few times a second at most.
const cost = new Float32Array(SIZE * SIZE);
const from = new Int32Array(SIZE * SIZE);
const seen = new Uint32Array(SIZE * SIZE);
let search = 0;

/** Cost of the tiles that are not plain ground: buildings everywhere, and the woods and streets of the rival towns. Kept until they change. */
let costly: { revision: string; tiles: Map<number, number> } | null = null;

function costlyTiles(game: Game) {
  const rivals = game.rivals.free.map((r) => `${r.stage}|${r.standing().length}|${r.nodes().length}`).join('|');
  const revision = `${game.mapRevision}|${game.buildings.length}|${game.buildings[game.buildings.length - 1]?.id}|${rivals}`;
  if (costly?.revision === revision) return costly.tiles;
  const tiles = new Map<number, number>();
  for (const r of game.rivals.free) {
    for (const k of r.roads()) {
      const [x, y] = k.split(',').map(Number);
      tiles.set(tileIndex(x, y), ROAD_COST);
    }
    for (const t of r.nodes()) tiles.set(tileIndex(t.x, t.y), NODE_COST);
    for (const b of r.standing()) tiles.set(tileIndex(b.x, b.y), BUILDING_COST);
  }
  for (const b of game.buildings) tiles.set(tileIndex(b.x, b.y), BUILDING_COST);
  costly = { revision, tiles };
  return tiles;
}

/** Cost of walking onto a tile; Infinity over water. */
function tileCost(game: Game, x: number, y: number, costs: Map<number, number>) {
  if (!game.inBounds(x, y) || !game.isGround(x, y)) return Infinity;
  const known = costs.get(tileIndex(x, y));
  if (known !== undefined) return known;
  if (!game.isActive(x, y)) return GROUND_COST;
  if (game.tileAt(x, y)!.node) return NODE_COST;
  return game.isRoad(x, y) ? ROAD_COST : GROUND_COST;
}

/**
 * Tile centres from (fx, fy) to (tx, ty), ending at (tx, ty) itself. Where water cuts the goal off,
 * the way leads as near as the land allows, then straight on.
 */
export function landPath(game: Game, fx: number, fy: number, tx: number, ty: number): Point[] {
  const sx = Math.round(fx);
  const sy = Math.round(fy);
  const gx = Math.round(tx);
  const gy = Math.round(ty);
  const goal = tileIndex(gx, gy);
  if (!game.inBounds(sx, sy) || !game.inBounds(gx, gy)) return [[tx, ty]];
  const costs = costlyTiles(game);
  const open = new Heap();
  search++;
  const start = tileIndex(sx, sy);
  visit(start, 0, -1);
  open.push(start, 0);
  let visited = 0;
  let nearest = start;
  let nearestDist = Infinity;
  while (open.size && visited++ < MAX_VISITED) {
    const i = open.pop();
    if (i === goal) break;
    const x = i % SIZE;
    const y = (i - x) / SIZE;
    const left = Math.hypot(gx - x, gy - y);
    if (left < nearestDist) [nearest, nearestDist] = [i, left];
    for (const [dx, dy, len] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      const step = tileCost(game, nx, ny, costs);
      // no cutting a corner of the shore
      if (step === Infinity || (dx && dy && (!game.isGround(x + dx, y) || !game.isGround(x, y + dy)))) continue;
      const n = tileIndex(nx, ny);
      const c = cost[i] + len * (n === goal ? GROUND_COST : step);
      if (seen[n] === search && c >= cost[n]) continue;
      visit(n, c, i);
      open.push(n, c + Math.hypot(gx - nx, gy - ny) * ROAD_COST);
    }
  }
  return seen[goal] === search ? trace(goal, tx, ty) : [...trace(nearest, nearest % SIZE, Math.floor(nearest / SIZE)), [tx, ty]];
}

function visit(i: number, c: number, prev: number) {
  seen[i] = search;
  cost[i] = c;
  from[i] = prev;
}

/** The tiles walked, from the first step to the goal, without the start tile. */
function trace(goal: number, tx: number, ty: number): Point[] {
  const path: Point[] = [[tx, ty]];
  for (let i = from[goal]; i >= 0 && from[i] >= 0; i = from[i]) path.push([i % SIZE, Math.floor(i / SIZE)]);
  return path.reverse();
}

/** Binary min-heap of tile indices by priority. */
class Heap {
  private items: number[] = [];
  private keys: number[] = [];

  get size() {
    return this.items.length;
  }

  push(item: number, key: number) {
    let i = this.items.length;
    this.items.push(item);
    this.keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= key) break;
      this.swap(i, p);
      i = p;
    }
  }

  pop(): number {
    const top = this.items[0];
    const lastItem = this.items.pop()!;
    const lastKey = this.keys.pop()!;
    if (!this.items.length) return top;
    this.items[0] = lastItem;
    this.keys[0] = lastKey;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < this.keys.length && this.keys[l] < this.keys[m]) m = l;
      if (r < this.keys.length && this.keys[r] < this.keys[m]) m = r;
      if (m === i) return top;
      this.swap(i, m);
      i = m;
    }
  }

  private swap(a: number, b: number) {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
  }
}
