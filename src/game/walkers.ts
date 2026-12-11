// Armies on foot: following a way across the land to a spot, worked out again only when the spot moves to another tile.
import type { Game } from './game';
import type { Point } from './island';
import { landPath } from './landPaths';
import { tileIndex } from './types';

/** Something that walks the island, in tile coordinates, with its speed this step in tiles a second (to draw it smoothly between steps). */
export interface Walker {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The way it is following, and the tile it leads to (not saved: worked out again after loading). */
  route?: { goal: number; path: Point[] };
}

/** A walker this close to where it is going has arrived, in tiles. */
const ARRIVED = 0.05;
/** Closer than this to the goal, in tiles, a walker goes straight at it. */
const STRAIGHT = 1.2;

/** Walk toward (tx, ty) along the land; true once there. */
export function walkTo(game: Game, w: Walker, tx: number, ty: number, speed: number, dt: number) {
  if (Math.hypot(tx - w.x, ty - w.y) < STRAIGHT) return march(w, tx, ty, speed, dt);
  const goal = tileIndex(Math.round(tx), Math.round(ty));
  if (w.route?.goal !== goal) w.route = { goal, path: landPath(game, w.x, w.y, tx, ty) };
  const path = w.route.path;
  if (path.length) path[path.length - 1] = [tx, ty];
  dropPassed(w, path);
  let budget = speed * dt;
  const x0 = w.x;
  const y0 = w.y;
  while (budget > 0 && path.length) {
    const [px, py] = path[0];
    const dist = Math.hypot(px - w.x, py - w.y);
    const step = Math.min(dist, budget);
    if (dist > 0) {
      w.x += ((px - w.x) * step) / dist;
      w.y += ((py - w.y) * step) / dist;
    }
    budget -= step;
    if (step >= dist) path.shift();
  }
  w.vx = (w.x - x0) / dt;
  w.vy = (w.y - y0) / dt;
  return !path.length;
}

/** Waypoints a walker was shoved past by its neighbours lie behind it: turning back for them would make it fight the push. */
function dropPassed(w: Walker, path: Point[]) {
  while (path.length > 1) {
    const [ax, ay] = path[0];
    const [bx, by] = path[1];
    if (Math.hypot(bx - w.x, by - w.y) >= Math.hypot(bx - ax, by - ay)) return;
    path.shift();
  }
}

/** Walk straight toward a spot; true once there. */
function march(w: Walker, tx: number, ty: number, speed: number, dt: number) {
  const ddx = tx - w.x;
  const ddy = ty - w.y;
  const dist = Math.hypot(ddx, ddy);
  if (dist < ARRIVED) return true;
  const k = Math.min(1, (speed * dt) / dist);
  w.vx = (ddx * k) / dt;
  w.vy = (ddy * k) / dt;
  w.x += ddx * k;
  w.y += ddy * k;
  return false;
}
