// Art for the Great Temple, three tiles a side, as it rises phase by phase: foundations, colonnade, walls and roof, sculptures, and the goddess before it.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, shade, poly, block, circle, diamond, drum, groundShadow, line, type Ctx } from './primitives';
import { column, logs, pediment } from './props';

const GOLD = '#e8b84a';
const GOLD_DARK = '#b07f2a';
const BRONZE = '#b98a4a';
/** Half the temple's width (its front faces the bottom left) and half its depth, in pixels along the ground; three steps lead up to it. */
const A = 28;
const B = 37;
const STEP = { count: 3, rise: 3, tread: 3 };
const COLUMN_H = 38;
const COLUMNS = { front: 6, side: 9 };
/** The temple stands back from the middle of its site, leaving a court for the altar and the statue. */
const SET_BACK = { x: 6, y: -3 };

/** A point `u` px toward the bottom right and `v` px toward the top right of (x, y) on the ground. */
const at = (x: number, y: number, u: number, v: number): [number, number] => [x + u + v, y + (u - v) / 2];

const spread = (n: number, half: number) => Array.from({ length: n }, (_, i) => -half + (2 * half * i) / (n - 1));

function drawGreatTemple(ctx: Ctx, x: number, y: number, _t: number, o: BuildingArtOpts) {
  const phase = o.phase ?? PHASES_SHOWN;
  groundShadow(ctx, x, y, 2.92);
  diamond(ctx, x, y, 2.86, '#d9c59c');
  diamond(ctx, x, y, 2.74, phase >= PHASES_SHOWN ? '#efe3c8' : '#e4d3ab');
  const tx = x + SET_BACK.x;
  const ty = y + SET_BACK.y;
  if (phase === 0) trench(ctx, tx, ty);
  else temple(ctx, tx, ty, phase);
  if (phase < PHASES_SHOWN) site(ctx, x, y, phase);
  else court(ctx, x, y);
}
const PHASES_SHOWN = 5;

/** The outline dug for the foundations, marked with pegs and rope. */
function trench(ctx: Ctx, x: number, y: number) {
  const a = A + 9;
  const b = B + 9;
  const corners = [at(x, y, -a, -b), at(x, y, a, -b), at(x, y, a, b), at(x, y, -a, b)];
  poly(ctx, corners.flat(), '#a88a5e');
  poly(ctx, corners.map(([cx, cy]) => [x + (cx - x) * 0.9, y + 1 + (cy - y) * 0.9]).flat(), '#c4a878');
  for (const [cx, cy] of corners) {
    ctx.fillStyle = PAL.woodDark;
    ctx.fillRect(cx - 1, cy - 7, 2, 8);
  }
  line(ctx, 0.8, '#efe6cf', [...corners.flat().map((v, i) => (i % 2 ? v - 5 : v)), corners[0][0], corners[0][1] - 5]);
}

function temple(ctx: Ctx, x: number, y: number, phase: number) {
  for (let i = 0; i < STEP.count; i++) {
    const out = (STEP.count - i) * STEP.tread;
    block(ctx, x, y - i * STEP.rise, A + out, B + out, STEP.rise, i % 2 ? PAL.marble : PAL.marbleShade);
  }
  if (phase < 2) return;
  const floor = y - STEP.count * STEP.rise;
  const us = spread(COLUMNS.front, A - 2);
  const vs = spread(COLUMNS.side, B - 2);
  // far sides first, then the house of the goddess, then the sides that hide it
  for (const v of [...vs].reverse()) column(ctx, ...at(x, floor, -(A - 2), v), COLUMN_H, 2);
  for (const u of us.slice(1)) column(ctx, ...at(x, floor, u, B - 2), COLUMN_H, 2);
  if (phase >= 3) cella(ctx, x, floor, phase);
  for (const v of [...vs].reverse().slice(0, -1)) column(ctx, ...at(x, floor, A - 2, v), COLUMN_H, 2.1);
  for (const u of us) column(ctx, ...at(x, floor, u, -(B - 2)), COLUMN_H, 2.1);
  if (phase >= 3) roof(ctx, x, floor - COLUMN_H - 1, phase);
}

/** The walled house of the goddess inside the colonnade, with its great door. */
function cella(ctx: Ctx, x: number, y: number, phase: number) {
  const b = B - 9;
  block(ctx, x, y, A - 9, b, COLUMN_H, PAL.plasterWarm);
  const door = (half: number, h: number, color: string) => {
    const [lx, ly] = at(x, y, -half, -b);
    const [rx, ry] = at(x, y, half, -b);
    poly(ctx, [lx, ly, rx, ry, rx, ry - h, lx, ly - h], color);
  };
  door(8, 31, PAL.marbleShade);
  door(6, 29, phase >= 5 ? GOLD_DARK : PAL.woodDark);
  if (phase < 5) return;
  // the doors of the finished temple stand open on the golden light inside
  door(3.6, 27, '#ffdf86');
}

function roof(ctx: Ctx, x: number, y: number, phase: number) {
  const carved = phase >= 4;
  block(ctx, x, y, A + 1, B + 1, 3, PAL.marble);
  block(ctx, x, y - 3, A + 0.5, B + 0.5, 4.5, carved ? PAL.aegean : PAL.marbleShade);
  if (carved) frieze(ctx, x, y - 3);
  block(ctx, x, y - 7.5, A + 3, B + 3, 1.8, PAL.marble);
  const eaves = y - 9.3;
  pediment(ctx, x, eaves, A + 3, B + 3, 19);
  tiles(ctx, x, eaves, A + 3, B + 3, 19);
  if (carved) sculptures(ctx, x, eaves);
}

/** Rows of tiles down the near slope of the roof, finer than a small temple's. */
function tiles(ctx: Ctx, x: number, y: number, a: number, b: number, rise: number) {
  for (let i = 1; i < 14; i++) {
    const v = -b + (i / 14) * 2 * b;
    const [ex, ey] = at(x, y, a, v);
    const [rx, ry] = at(x, y - rise, 0, v);
    line(ctx, 0.7, shade(PAL.terracotta, 0.86), [rx, ry, ex, ey]);
  }
}

/** Marble panels set in the blue band over the columns, on the two sides in sight. */
function frieze(ctx: Ctx, x: number, y: number) {
  const panel = (p: [number, number], q: [number, number], color: string) => poly(ctx, [p[0], p[1] - 0.8, q[0], q[1] - 0.8, q[0], q[1] - 3.8, p[0], p[1] - 3.8], color);
  for (const u of spread(8, A - 3)) panel(at(x, y, u - 1.6, -B - 0.5), at(x, y, u + 1.6, -B - 0.5), '#f6ecd4');
  for (const v of spread(12, B - 3)) panel(at(x, y, A + 0.5, v - 1.6), at(x, y, A + 0.5, v + 1.6), '#cfc3aa');
}

/** Gods and horses in the pediment, and gilded ornaments on its corners. */
function sculptures(ctx: Ctx, x: number, y: number) {
  const front = -B - 3;
  for (const u of [-17, -11, -5.5, 0, 5.5, 11, 17]) {
    const [px, py] = at(x, y, u, front);
    const h = 11.5 - Math.abs(u) * 0.48;
    const color = u ? '#f6f0e2' : GOLD;
    ctx.fillStyle = color;
    ctx.fillRect(px - 1.3, py - 1 - h, 2.6, h);
    circle(ctx, px, py - 1.6 - h, 1.5, color);
  }
  for (const [u, rise] of [[-A - 3, 0], [0, 19], [A + 3, 0]]) {
    const [px, py] = at(x, y - rise, u, front);
    poly(ctx, [px - 2.6, py, px + 2.6, py, px + 3.6, py - 6, px, py - 3.6, px - 3.6, py - 6], GOLD);
  }
}

/** What lies about while the builders are at work: blocks, drums, beams and the crane. */
function site(ctx: Ctx, x: number, y: number, phase: number) {
  const [cx, cy] = at(x, y, 38, -33);
  if (phase < 3) {
    for (const [dx, dy] of [[0, 0], [9, -4.5], [4, -8]]) block(ctx, cx + dx, cy + dy, 3.4, 3.4, 4.5, PAL.marble);
    drum(ctx, cx - 11, cy + 1, 3.4, 3.4, 4, PAL.marble);
  } else logs(ctx, cx, cy);
  if (phase < 4) crane(ctx, ...at(x, y, 40, 4), phase ? 66 : 44);
  else scaffold(ctx, ...at(x + SET_BACK.x, y + SET_BACK.y, -8, -B - 12));
}

/** Wooden crane on two legs, a block hanging from its rope over the temple. */
function crane(ctx: Ctx, x: number, y: number, h: number) {
  const top: [number, number] = [x - 12, y - h];
  line(ctx, 1, '#8c7a5c', [x + 14, y - 4, ...top]);
  for (const dx of [-5, 5]) line(ctx, 2.4, PAL.woodDark, [x + dx, y + dx / 2, ...top]);
  line(ctx, 1.8, PAL.wood, [x - 7, y - h * 0.42, x + 1.4, y - h * 0.4]);
  line(ctx, 1, '#8c7a5c', [top[0], top[1], top[0] - 3, top[1] + 15]);
  block(ctx, top[0] - 3, top[1] + 21, 3, 3, 5, PAL.marble);
  circle(ctx, top[0], top[1], 1.8, PAL.wood);
}

/** Poles and planks before the front, for the sculptors. */
function scaffold(ctx: Ctx, x: number, y: number) {
  const ends = [-14, 0, 14];
  for (const u of ends) line(ctx, 1.4, PAL.woodDark, [...at(x, y, u, 0), ...at(x, y - 62, u, 0)]);
  for (const h of [20, 40, 58]) line(ctx, 2, PAL.wood, [...at(x, y - h, -17, 0), ...at(x, y - h, 17, 0)]);
}

/** Before the finished temple: the goddess with spear and shield, and the altar. */
function court(ctx: Ctx, x: number, y: number) {
  goddess(ctx, ...at(x, y, -33, -39));
  const [ax, ay] = at(x, y, 16, -42);
  block(ctx, ax, ay, 5, 3, 2, PAL.marbleShade);
  block(ctx, ax, ay - 2, 4, 2.2, 5, PAL.marble);
  poly(ctx, [ax - 3, ay - 7, ax + 3, ay - 7, ax + 0.6, ay - 15], '#e8742c');
  poly(ctx, [ax - 1.6, ay - 7, ax + 1.6, ay - 7, ax + 0.2, ay - 11.5], '#f6c84a');
}

/** Athena in bronze and gold on a marble plinth, taller than any man. */
function goddess(ctx: Ctx, x: number, y: number) {
  block(ctx, x, y, 6, 6, 3, PAL.marbleShade);
  block(ctx, x, y - 3, 4.6, 4.6, 8, PAL.marble);
  const foot = y - 11;
  line(ctx, 1.5, GOLD_DARK, [x + 8, foot + 1, x + 8, foot - 38]);
  poly(ctx, [x + 6.4, foot - 37, x + 8, foot - 43, x + 9.6, foot - 37], GOLD);
  // robe falling in folds, the aegis over the shoulders
  poly(ctx, [x - 5, foot, x + 5, foot, x + 3.6, foot - 22, x - 3.6, foot - 22], GOLD);
  poly(ctx, [x + 1, foot, x + 5, foot, x + 3.6, foot - 22, x + 0.8, foot - 22], GOLD_DARK);
  for (const dx of [-3, -1]) line(ctx, 0.7, GOLD_DARK, [x + dx * 1.2, foot - 0.5, x + dx * 0.8, foot - 14]);
  poly(ctx, [x - 4.4, foot - 16, x + 4.4, foot - 16, x + 3.8, foot - 23, x - 3.8, foot - 23], BRONZE);
  line(ctx, 2.2, GOLD, [x + 3.4, foot - 21, x + 8, foot - 19]);
  circle(ctx, x, foot - 26, 2.9, '#f3d79a');
  // crested helmet
  poly(ctx, [x - 3.3, foot - 26.5, x + 3.3, foot - 26.5, x + 2.4, foot - 30, x - 2.4, foot - 30], GOLD);
  poly(ctx, [x - 4.6, foot - 27, x - 3, foot - 32.5, x + 2.6, foot - 33, x + 3.4, foot - 30, x - 2, foot - 30], '#9e2f2a');
  circle(ctx, x - 6.5, foot - 9, 5.6, GOLD_DARK);
  circle(ctx, x - 6.5, foot - 9, 4.4, GOLD);
  circle(ctx, x - 6.5, foot - 9, 1.6, '#9e2f2a');
}

export const GREAT_TEMPLE_ART: Partial<Record<BuildingId, BuildingArt>> = { greatTemple: drawGreatTemple };
