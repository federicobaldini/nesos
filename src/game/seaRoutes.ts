// Ships' courses over open water between two points of the map, found tile by tile and straightened, and positions along a course.
import type { Game } from './game';
import { SIZE, type Point } from './island';
import { tileCoords, tileIndex } from './types';

/** The eight ways a ship may turn from one tile to the next. */
const DIRS8: Point[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
/** Steps per tile when checking that a straight leg stays on the water. */
const SIGHT_STEPS = 3;

/** Water a ship can sail: on the map and not land of any island. */
const sailable = (game: Game, x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && !game.isGround(x, y);

/** Length of a path, in tiles. */
export const pathLength = (p: Point[]) => p.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

/** The point a share `k` of the way along a path, and the direction it heads there. */
export function alongPath(p: Point[], k: number): { at: Point; dir: Point } {
  let left = Math.max(0, Math.min(1, k)) * pathLength(p);
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= d || i === p.length - 1) {
      const f = d ? Math.min(1, left / d) : 0;
      return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], dir: [b[0] - a[0], b[1] - a[1]] };
    }
    left -= d;
  }
  return { at: p[0], dir: [0, 0] };
}

/**
 * The shortest course over water from one point to another (each on or next to the water), as a few straight legs.
 * A straight line when no course exists, as a last resort.
 */
export function seaCourse(game: Game, from: Point, to: Point): Point[] {
  const tiles = waterPath(game, nearestWater(game, from), nearestWater(game, to));
  if (!tiles) return [from, to];
  return straighten(game, [from, ...tiles.map(tileCoords), to]);
}

/** The water tile at or right next to a point. */
function nearestWater(game: Game, [x, y]: Point): number {
  const [rx, ry] = [Math.round(x), Math.round(y)];
  if (sailable(game, rx, ry)) return tileIndex(rx, ry);
  const near = DIRS8.find(([dx, dy]) => sailable(game, rx + dx, ry + dy));
  return near ? tileIndex(rx + near[0], ry + near[1]) : tileIndex(rx, ry);
}

/** Breadth-first search over the water tiles; null when the two are not linked by water. */
function waterPath(game: Game, start: number, goal: number): number[] | null {
  const prev = new Map<number, number>([[start, -1]]);
  const queue = [start];
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    if (i === goal) {
      const path: number[] = [];
      for (let j = i; j !== -1; j = prev.get(j)!) path.push(j);
      return path.reverse();
    }
    const [x, y] = tileCoords(i);
    for (const [dx, dy] of DIRS8) {
      const j = tileIndex(x + dx, y + dy);
      // a diagonal step must not cut a corner of land
      if (prev.has(j) || !sailable(game, x + dx, y + dy) || !sailable(game, x + dx, y) || !sailable(game, x, y + dy)) continue;
      prev.set(j, i);
      queue.push(j);
    }
  }
  return null;
}

/** Drops every point a ship can skip by sailing straight on to a later one without touching land. */
function straighten(game: Game, path: Point[]): Point[] {
  const out = [path[0]];
  let i = 0;
  while (i < path.length - 1) {
    let j = path.length - 1;
    while (j > i + 1 && !clearLeg(game, path[i], path[j])) j--;
    out.push(path[j]);
    i = j;
  }
  return out;
}

/** Whether the straight leg between two points stays on the water (its ends may touch the shore). */
function clearLeg(game: Game, a: Point, b: Point) {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * SIGHT_STEPS);
  for (let s = 1; s < steps; s++) {
    const f = s / steps;
    if (!sailable(game, Math.round(a[0] + (b[0] - a[0]) * f), Math.round(a[1] + (b[1] - a[1]) * f))) return false;
  }
  return true;
}
