// Border walls: a stretch of crenellated stone wall along one tile edge, with a square tower now and then.
import { PAL, box, poly, shade, type Ctx } from './primitives';

const STONE = PAL.limestone;
/** Height of the wall and of its towers, in pixels. */
const WALL_H = 9;
const TOWER_H = 20;
/** Battlements along the top of each stretch, and their size. */
const MERLONS = 3;
const MERLON_K = 0.06;
const MERLON_H = 3;
/** Footprint of a tower, as a share of a tile. */
const TOWER_K = 0.26;

type Pt = { x: number; y: number };

/**
 * A wall along the edge from `a` to `b` (world pixels, ground level). `t` is half the wall's
 * thickness as a screen offset; `light` shades the face by which way it looks.
 */
export function borderWall(ctx: Ctx, a: Pt, b: Pt, t: Pt, light: number, tower: boolean) {
  // the face toward the viewer is the one lower on screen
  const s = t.y >= 0 ? 1 : -1;
  const f = { x: t.x * s, y: t.y * s };
  const af = { x: a.x + f.x, y: a.y + f.y };
  const bf = { x: b.x + f.x, y: b.y + f.y };
  const ab = { x: a.x - f.x, y: a.y - f.y };
  const bb = { x: b.x - f.x, y: b.y - f.y };
  poly(ctx, [af.x, af.y, bf.x, bf.y, bf.x, bf.y - WALL_H, af.x, af.y - WALL_H], shade(STONE, light));
  poly(ctx, [ab.x, ab.y - WALL_H, bb.x, bb.y - WALL_H, bf.x, bf.y - WALL_H, af.x, af.y - WALL_H], shade(STONE, 1.06));
  for (let i = 0; i < MERLONS; i++) {
    const k = (i + 0.5) / MERLONS;
    box(ctx, af.x + (bf.x - af.x) * k, af.y + (bf.y - af.y) * k - WALL_H, MERLON_K, MERLON_H, STONE);
  }
  if (!tower) return;
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  box(ctx, m.x, m.y, TOWER_K, TOWER_H, STONE);
  for (const [dx, dy] of [
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, 0],
  ])
    box(ctx, m.x + dx * 6, m.y + dy * 3 - TOWER_H, MERLON_K, MERLON_H, STONE);
}
