// Procedural isometric art: every sprite is drawn with canvas primitives, no image assets.
import type { BuildingId, NodeType } from '../game/defs';

export const HW = 32; // half tile width
export const HH = 16; // half tile height

type Ctx = CanvasRenderingContext2D;

/** Mediterranean palette shared by all sprites. */
export const PAL = {
  plaster: '#f7f1e3',
  plasterWarm: '#f1e2c6',
  marble: '#f3efe6',
  marbleShade: '#ddd5c6',
  terracotta: '#cf6a43',
  terracottaDark: '#a9502f',
  ochre: '#dca86a',
  limestone: '#e2d6bf',
  blackFigure: '#2b2420',
  aegean: '#2f6fa8',
  wood: '#9a6a43',
  woodDark: '#6e4a2f',
  pine: '#3f7d3c',
  pineLight: '#58994d',
  cypress: '#2f6a3e',
  olive: '#97ad74',
  oliveDark: '#7a9160',
  fig: '#6b3a6b',
  barley: '#e3c25a',
  hull: '#3a2c25',
  sail: '#f3e6c8',
};

const shadeCache = new Map<string, string>();
export function shade(hex: string, f: number): string {
  const key = hex + f;
  let c = shadeCache.get(key);
  if (c) return c;
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  c = `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
  shadeCache.set(key, c);
  return c;
}

export function poly(ctx: Ctx, pts: number[], fill: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function diamond(ctx: Ctx, x: number, y: number, k: number, fill: string) {
  poly(ctx, [x, y - HH * k, x + HW * k, y, x, y + HH * k, x - HW * k, y], fill);
}

export function diamondPath(ctx: Ctx, x: number, y: number, k: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - HH * k);
  ctx.lineTo(x + HW * k, y);
  ctx.lineTo(x, y + HH * k);
  ctx.lineTo(x - HW * k, y);
  ctx.closePath();
}

/** Isometric box standing on ground point (x, y), footprint scale k, height h. */
export function box(ctx: Ctx, x: number, y: number, k: number, h: number, color: string) {
  const hw = HW * k;
  const hh = HH * k;
  poly(ctx, [x - hw, y, x, y + hh, x, y + hh - h, x - hw, y - h], shade(color, 0.9));
  poly(ctx, [x, y + hh, x + hw, y, x + hw, y - h, x, y + hh - h], shade(color, 0.72));
  poly(ctx, [x, y - hh - h, x + hw, y - h, x, y + hh - h, x - hw, y - h], shade(color, 1.06));
}

/** Pyramid roof whose base sits at (x, y). */
export function pyramid(ctx: Ctx, x: number, y: number, k: number, rh: number, color: string) {
  const hw = HW * k;
  const hh = HH * k;
  poly(ctx, [x - hw, y, x, y + hh, x, y - rh], shade(color, 0.98));
  poly(ctx, [x, y + hh, x + hw, y, x, y - rh], shade(color, 0.72));
}

/** Gable roof whose base sits at (x, y); ridge runs toward the bottom-right. */
export function gable(ctx: Ctx, x: number, y: number, k: number, rh: number, roof: string, wall: string) {
  const hw = HW * k;
  const hh = HH * k;
  const r1x = x - hw / 2;
  const r1y = y - hh / 2 - rh;
  const r2x = x + hw / 2;
  const r2y = y + hh / 2 - rh;
  poly(ctx, [x, y - hh, x + hw, y, r2x, r2y, r1x, r1y], shade(roof, 0.75));
  poly(ctx, [x + hw, y, x, y + hh, r2x, r2y], shade(wall, 0.72));
  poly(ctx, [x - hw, y, x, y + hh, r2x, r2y, r1x, r1y], shade(roof, 1));
  // tile ridges on the front slope
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    const ax = x - hw + (x - (x - hw)) * t;
    const ay = y + hh * t;
    const bx = r1x + (r2x - r1x) * t;
    const by = r1y + (r2y - r1y) * t;
    ctx.strokeStyle = shade(roof, 0.82);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
}

/** Dome sitting on (x, y) with radius r. */
function dome(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.bezierCurveTo(x - r, y - r * 1.35, x + r, y - r * 1.35, x + r, y);
  ctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI);
  ctx.fillStyle = shade(color, 0.78);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.bezierCurveTo(x - r, y - r * 1.35, x + r * 0.2, y - r * 1.3, x + r * 0.15, y + r * 0.5);
  ctx.ellipse(x, y, r, r * 0.5, 0, Math.PI * 0.45, Math.PI);
  ctx.fillStyle = shade(color, 1);
  ctx.fill();
}

/** Rectangle on the left (front-left) face of a box. u: 0..1 along the face, v: pixels up. */
function leftRect(ctx: Ctx, x: number, y: number, k: number, u0: number, u1: number, v0: number, v1: number, c: string) {
  const hw = HW * k;
  const hh = HH * k;
  const P = (u: number, v: number) => [x - hw + u * hw, y + u * hh - v];
  poly(ctx, [...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1)], c);
}
function rightRect(ctx: Ctx, x: number, y: number, k: number, u0: number, u1: number, v0: number, v1: number, c: string) {
  const hw = HW * k;
  const hh = HH * k;
  const P = (u: number, v: number) => [x + u * hw, y + hh - u * hh - v];
  poly(ctx, [...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1)], c);
}

/** Small dark window on the left face. */
function window_(ctx: Ctx, x: number, y: number, k: number, u: number, v: number) {
  leftRect(ctx, x, y, k, u - 0.06, u + 0.06, v, v + 5, '#3b3430');
}

/** Low hipped roof of terracotta tiles with overhanging eaves and antefixes along the front edges. */
function hipRoof(ctx: Ctx, x: number, y: number, k: number, rh: number, color: string = PAL.terracotta) {
  const e = k + 0.1;
  const hw = HW * e;
  const hh = HH * e;
  const ax = x;
  const ay = y - rh;
  // eave fascia
  poly(ctx, [x - hw, y, x, y + hh, x + hw, y, x + hw, y + 2, x, y + hh + 2, x - hw, y + 2], shade(color, 0.55));
  // back slopes (visible because the pitch is low), then front slopes
  poly(ctx, [x - hw, y, x, y - hh, ax, ay], shade(color, 1.12));
  poly(ctx, [x, y - hh, x + hw, y, ax, ay], shade(color, 0.92));
  poly(ctx, [x - hw, y, x, y + hh, ax, ay], shade(color, 1));
  poly(ctx, [x, y + hh, x + hw, y, ax, ay], shade(color, 0.74));
  // tile rows
  ctx.lineWidth = 0.8;
  for (let i = 1; i < 5; i++) {
    const u = i / 5;
    ctx.strokeStyle = shade(color, 0.84);
    ctx.beginPath();
    ctx.moveTo(x - hw + u * hw, y + u * hh);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.strokeStyle = shade(color, 0.62);
    ctx.beginPath();
    ctx.moveTo(x + u * hw, y + hh - u * hh);
    ctx.lineTo(ax, ay);
    ctx.stroke();
  }
  // ridge cap and antefixes
  circle(ctx, ax, ay - 0.5, 1.4, shade(color, 0.8));
  for (let i = 0; i <= 5; i++) {
    const u = i / 5;
    circle(ctx, x - hw + u * hw, y + u * hh + 1, 0.65, '#f0d3ad');
    if (i) circle(ctx, x + u * hw, y + hh - u * hh + 1, 0.65, '#cfa983');
  }
}

/** Plastered wall block on a rubble-stone socle. */
function wall(ctx: Ctx, x: number, y: number, k: number, h: number, color: string) {
  box(ctx, x, y, k, h, color);
  leftRect(ctx, x, y, k, 0, 1, 0, 3, shade(PAL.limestone, 0.86));
  rightRect(ctx, x, y, k, 0, 1, 0, 3, shade(PAL.limestone, 0.66));
}

/** Doorway on the left face, with a lintel. */
function door(ctx: Ctx, x: number, y: number, k: number, u: number, h = 8) {
  leftRect(ctx, x, y, k, u - 0.1, u + 0.1, 0, h + 1.5, shade(PAL.limestone, 0.95));
  leftRect(ctx, x, y, k, u - 0.08, u + 0.08, 0, h, PAL.woodDark);
}

function circle(ctx: Ctx, x: number, y: number, r: number, c: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = c;
  ctx.fill();
}

function groundShadow(ctx: Ctx, x: number, y: number, k: number) {
  ctx.fillStyle = 'rgba(60,50,20,0.16)';
  diamondPath(ctx, x + 2, y + 2, k);
  ctx.fill();
}

function smoke(ctx: Ctx, x: number, y: number, t: number) {
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.45 + i / 4) % 1;
    ctx.globalAlpha = (1 - p) * 0.5;
    circle(ctx, x + Math.sin(p * 5 + i) * 3 + p * 8, y - p * 34, 3 + p * 6, '#efe9df');
  }
  ctx.globalAlpha = 1;
}

function flag(ctx: Ctx, x: number, y: number, h: number, color: string, t: number) {
  ctx.strokeStyle = '#5a4434';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  const w = Math.sin(t * 4 + x) * 2;
  poly(ctx, [x, y - h, x + 13, y - h + 4 + w, x, y - h + 8], color);
}

function logs(ctx: Ctx, x: number, y: number) {
  for (const [dx, dy] of [
    [0, 0],
    [6, 3],
    [3, -3],
  ]) {
    circle(ctx, x + dx, y + dy, 3.2, '#8a5a34');
    circle(ctx, x + dx, y + dy, 1.6, '#e0b57c');
  }
}

function sack(ctx: Ctx, x: number, y: number) {
  ctx.beginPath();
  ctx.ellipse(x, y - 3, 3.4, 3.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d8c39a';
  ctx.fill();
  ctx.fillStyle = '#b29a6c';
  ctx.fillRect(x - 1.2, y - 7.5, 2.4, 1.6);
}

/** Amphora with a black-figure band. */
function amphora(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y - 5 * s, 3.5 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAL.terracotta;
  ctx.fill();
  ctx.fillStyle = PAL.blackFigure;
  ctx.fillRect(x - 3.4 * s, y - 6.5 * s, 6.8 * s, 2.6 * s);
  ctx.fillRect(x - 1.5 * s, y - 12 * s, 3 * s, 3 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x - 2 * s, y - 9 * s, 1.2 * s, 2.5 * s);
}

/** Greek ship: dark hull, painted eye on the prow, square striped sail when `sail` is set. */
export function ship(ctx: Ctx, x: number, y: number, t: number, sail: boolean) {
  const by = y + Math.sin(t * 2 + x) * 1.5;
  poly(ctx, [x - 14, by - 6, x + 12, by - 5, x + 16, by - 9, x + 9, by + 3, x - 10, by + 3], PAL.hull);
  poly(ctx, [x - 13, by - 4, x + 12, by - 3, x + 11, by - 1, x - 12, by - 2], PAL.terracotta);
  circle(ctx, x + 10, by - 5, 1.6, '#f6f1e4');
  circle(ctx, x + 10.3, by - 5, 0.8, PAL.blackFigure);
  if (sail) {
    ctx.strokeStyle = PAL.woodDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 1, by - 5);
    ctx.lineTo(x - 1, by - 28);
    ctx.stroke();
    const w = Math.sin(t * 1.5) * 1;
    poly(ctx, [x - 10, by - 26, x + 8, by - 26, x + 8 + w, by - 11, x - 10 + w, by - 11], PAL.sail);
    for (let i = 0; i < 3; i++)
      poly(ctx, [x - 10 + i * 6, by - 26, x - 7 + i * 6, by - 26, x - 7 + i * 6 + w, by - 11, x - 10 + i * 6 + w, by - 11], 'rgba(207,106,67,0.75)');
  } else {
    // oars
    ctx.strokeStyle = PAL.woodDark;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = Math.sin(t * 3 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(x - 6 + i * 6, by - 2);
      ctx.lineTo(x - 9 + i * 6 + a, by + 6);
      ctx.stroke();
    }
  }
}

/** Doric column standing on (x, y). */
function column(ctx: Ctx, x: number, y: number, h: number, r = 2.2) {
  ctx.fillStyle = PAL.marble;
  ctx.fillRect(x - r, y - h, r * 2, h);
  ctx.fillStyle = PAL.marbleShade;
  ctx.fillRect(x, y - h, r, h);
  ctx.fillStyle = 'rgba(120,100,80,0.18)';
  ctx.fillRect(x - r * 0.4, y - h, 0.6, h);
  ctx.fillStyle = PAL.marble;
  ctx.fillRect(x - r - 1, y - h - 1.5, r * 2 + 2, 2);
}

/** Columns along the two front edges of a footprint with scale k at ground (x, y). */
function colonnade(ctx: Ctx, x: number, y: number, k: number, h: number, perSide: number, sides: 'left' | 'both' = 'both') {
  const hw = HW * k;
  const hh = HH * k;
  const pts: [number, number][] = [];
  for (let i = 0; i < perSide; i++) {
    const u = (i + 0.5) / perSide;
    pts.push([x - hw + u * hw, y + u * hh]);
    if (sides === 'both') pts.push([x + u * hw, y + hh - u * hh]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [px, py] of pts) column(ctx, px, py, h);
}

function statue(ctx: Ctx, x: number, y: number) {
  box(ctx, x, y, 0.12, 7, PAL.marble);
  const top = y - 7;
  ctx.fillStyle = '#a07a45';
  ctx.fillRect(x - 2, top - 10, 4, 10);
  circle(ctx, x, top - 12, 2.2, '#a07a45');
  ctx.fillRect(x + 1, top - 10, 5, 1.5);
}

// ---------------- resource nodes ----------------

export function drawNode(ctx: Ctx, type: NodeType, x: number, y: number, rnd: number, wob: number, t: number) {
  x += (rnd - 0.5) * 8;
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === 'tree') {
    const s = 0.85 + rnd * 0.35;
    const sway = Math.sin(t * 1.3 + rnd * 10) * 0.8 + wob;
    if (rnd < 0.35) {
      // cypress
      ctx.fillStyle = PAL.woodDark;
      ctx.fillRect(x - 1.5, y - 5, 3, 5);
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.6, y - 20 * s, 5.5 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.cypress;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - 2 + sway * 0.6, y - 23 * s, 2.5 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade(PAL.cypress, 1.25);
      ctx.fill();
    } else if (rnd < 0.75) {
      // umbrella (stone) pine
      ctx.strokeStyle = '#7a5538';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y - 14 * s, x + sway, y - 24 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x + sway, y - 26 * s, 15 * s, 6.5 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.pine;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + sway - 2, y - 28.5 * s, 11 * s, 4.2 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.pineLight;
      ctx.fill();
    } else {
      // holm oak
      ctx.fillStyle = '#7a5134';
      ctx.fillRect(x - 2, y - 12 * s, 4, 12 * s);
      circle(ctx, x + sway, y - 20 * s, 11 * s, '#4a8540');
      circle(ctx, x + sway - 4 * s, y - 24 * s, 7 * s, '#5f9c50');
      circle(ctx, x + sway + 5 * s, y - 18 * s, 5 * s, '#3d7536');
    }
  } else if (type === 'rock') {
    const j = wob * 0.5;
    poly(ctx, [x - 12 + j, y, x - 9 + j, y - 9, x - 2, y - 13, x + 8, y - 10, x + 12, y - 2, x + 6, y + 3, x - 6, y + 3], '#d9d3c7');
    poly(ctx, [x - 9 + j, y - 9, x - 2, y - 13, x + 8, y - 10, x + 2, y - 5, x - 6, y - 5], '#f8f6f0');
    ctx.strokeStyle = 'rgba(120,120,130,0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 7 + j, y - 2);
    ctx.lineTo(x - 1, y - 6);
    ctx.lineTo(x + 6, y - 4);
    ctx.stroke();
    if (rnd > 0.5) poly(ctx, [x + 9, y + 4, x + 11, y - 1, x + 16, y - 1, x + 17, y + 4], '#ccc5b8');
  } else if (type === 'copper') {
    // weathered outcrop streaked with green malachite and coppery rust
    const j = wob * 0.5;
    poly(ctx, [x - 11 + j, y + 1, x - 8 + j, y - 7, x - 1, y - 11, x + 7, y - 8, x + 11, y - 1, x + 5, y + 3, x - 5, y + 3], '#8f7b6a');
    poly(ctx, [x - 8 + j, y - 7, x - 1, y - 11, x + 7, y - 8, x + 2, y - 4, x - 5, y - 4], '#a8927e');
    for (const [dx, dy, c] of [
      [-5, -3, '#4fa08a'],
      [3, -7, '#5fb39a'],
      [6, -1, '#c9773e'],
      [-1, 0, '#c9773e'],
    ] as [number, number, string][])
      poly(ctx, [x + dx + j, y + dy, x + dx + 3 + j, y + dy - 1.2, x + dx + 2 + j, y + dy + 1, x + dx - 1 + j, y + dy + 1.5], c);
    if (rnd > 0.5) poly(ctx, [x + 9, y + 4, x + 11, y, x + 15, y, x + 16, y + 4], '#7d6a5a');
  } else {
    // fig tree
    const j = wob * 0.6;
    ctx.strokeStyle = '#8a7560';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 3, y - 6, x + j, y - 10);
    ctx.stroke();
    circle(ctx, x - 6 + j, y - 12, 6.5, '#467f3c');
    circle(ctx, x + 6 + j, y - 12, 6.5, '#3e7535');
    circle(ctx, x + j, y - 17, 7.5, '#5a984a');
    for (const [dx, dy] of [
      [-6, -13],
      [3, -19],
      [7, -10],
      [-1, -10],
      [-4, -18],
    ])
      circle(ctx, x + dx + j, y + dy, 1.9, PAL.fig);
  }
}

// ---------------- buildings ----------------

export interface BuildingArtOpts {
  stage: number;
  working: boolean;
  /** Stable per-building variation. */
  variant: number;
  /** Screen-space offset toward water (coastal buildings). */
  water?: { x: number; y: number };
}

function oliveTree(ctx: Ctx, x: number, y: number, t: number, s = 1) {
  ctx.strokeStyle = '#7d6a55';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 2, y - 4 * s, x + 1, y - 7 * s);
  ctx.stroke();
  const sw = Math.sin(t * 1.2 + x) * 0.5;
  circle(ctx, x - 3 + sw, y - 9 * s, 4.5 * s, PAL.oliveDark);
  circle(ctx, x + 3 + sw, y - 9 * s, 4.5 * s, PAL.olive);
  circle(ctx, x + sw, y - 12 * s, 4.5 * s, shade(PAL.olive, 1.1));
  ctx.fillStyle = '#3f3a52';
  ctx.fillRect(x - 2 + sw, y - 10 * s, 1.5, 1.5);
  ctx.fillRect(x + 3 + sw, y - 12 * s, 1.5, 1.5);
}

export function drawBuilding(ctx: Ctx, type: BuildingId, x: number, y: number, t: number, o: BuildingArtOpts) {
  switch (type) {
    case 'hall':
      return drawAgora(ctx, x, y, t, o.stage);
    case 'house': {
      // courtyard house: low walled yard in front, living rooms with a tiled roof at the back
      const wc = o.variant % 2 ? PAL.plaster : PAL.plasterWarm;
      groundShadow(ctx, x, y, 0.72);
      wall(ctx, x, y, 0.68, 6, wc);
      diamond(ctx, x, y - 6, 0.58, '#dcc79c');
      rightRect(ctx, x, y, 0.68, 0.5, 0.68, 0, 6, '#cdb58a');
      const hx = x + 4;
      const hy = y - 6;
      if (o.variant % 3 === 1) {
        // portico on wooden posts in front of the rooms
        for (const u of [0.15, 0.85]) column(ctx, hx - 15 + u * 13 - 1, hy + u * 6.5 + 7, 12, 1.4);
      }
      wall(ctx, hx, hy, 0.42, 14, wc);
      door(ctx, hx, hy, 0.42, 0.62);
      leftRect(ctx, hx, hy, 0.42, 0.22, 0.32, 9, 12, '#3b3430');
      rightRect(ctx, hx, hy, 0.42, 0.45, 0.55, 9, 12, '#3b3430');
      if (o.variant % 3 === 2) {
        // flat roof terrace with a vine pergola
        box(ctx, hx, hy - 14, 0.42, 2, wc);
        ctx.strokeStyle = PAL.wood;
        ctx.lineWidth = 1.4;
        for (const dx of [-7, 7]) {
          ctx.beginPath();
          ctx.moveTo(hx + dx, hy - 16 + Math.abs(dx) / 4);
          ctx.lineTo(hx + dx, hy - 25 + Math.abs(dx) / 4);
          ctx.stroke();
        }
        poly(ctx, [hx - 9, hy - 25, hx, hy - 29, hx + 9, hy - 25, hx, hy - 21], 'rgba(110,145,65,0.9)');
      } else {
        hipRoof(ctx, hx, hy - 14, o.variant % 3 === 1 ? 0.52 : 0.42, 6);
      }
      amphora(ctx, x - 11, y + 2, 0.75);
      if (o.variant % 2) oliveTree(ctx, x - 3, y + 6, 0, 0.45);
      return;
    }
    case 'woodcutter': {
      groundShadow(ctx, x, y, 0.65);
      wall(ctx, x - 6, y - 4, 0.36, 11, PAL.plasterWarm);
      door(ctx, x - 6, y - 4, 0.36, 0.55, 7);
      hipRoof(ctx, x - 6, y - 15, 0.36, 5);
      // open woodshed: plank roof on two posts over stacked logs
      logs(ctx, x + 8, y + 3);
      logs(ctx, x + 13, y);
      box(ctx, x + 4, y + 8, 0.05, 11, PAL.woodDark);
      box(ctx, x + 19, y + 1, 0.05, 13, PAL.woodDark);
      poly(ctx, [x + 1, y - 2, x + 21, y - 12, x + 23, y - 10, x + 3, y], PAL.wood);
      poly(ctx, [x + 3, y, x + 23, y - 10, x + 23, y - 8.5, x + 3, y + 1.5], PAL.woodDark);
      // chopping block with an axe
      ctx.beginPath();
      ctx.ellipse(x - 13, y + 9, 3.5, 1.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e0b57c';
      ctx.fill();
      ctx.fillStyle = '#8a5a34';
      ctx.fillRect(x - 16.5, y + 9, 7, 3);
      ctx.strokeStyle = PAL.woodDark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 8);
      ctx.lineTo(x - 8, y + 1);
      ctx.stroke();
      poly(ctx, [x - 13.5, y + 9, x - 11, y + 5, x - 10, y + 8], '#9aa0a6');
      return;
    }
    case 'quarry': {
      diamond(ctx, x, y, 0.85, '#dcd6ca');
      diamond(ctx, x, y + 1, 0.6, '#c4bcae');
      box(ctx, x - 8, y + 2, 0.16, 6, PAL.marble);
      box(ctx, x + 7, y + 3, 0.16, 6, '#ece7dd');
      box(ctx, x + 1, y - 3, 0.16, 9, '#f8f6f0');
      ctx.strokeStyle = PAL.woodDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 14, y - 2);
      ctx.lineTo(x + 14, y - 26);
      ctx.lineTo(x + 2, y - 22);
      ctx.stroke();
      const swing = o.working ? Math.sin(t * 2) * 3 : 0;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 3, y - 22);
      ctx.lineTo(x + 3 + swing, y - 12);
      ctx.stroke();
      return;
    }
    case 'garden': {
      // barley field
      diamond(ctx, x, y + 1, 0.92, '#8a5a34');
      diamond(ctx, x, y, 0.88, '#b08a4a');
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++) {
          const a = (i + 0.5) / 5 - 0.5;
          const b = (j + 0.5) / 5 - 0.5;
          const px = x + (a - b) * HW * 0.88;
          const py = y + (a + b) * HH * 0.88;
          const sway = o.working ? Math.sin(t * 2 + i * 0.7 + j) * 1.2 : 0;
          ctx.strokeStyle = shade(PAL.barley, 0.85);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + sway, py - 7);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(px + sway, py - 8, 1.3, 2.4, 0.2, 0, Math.PI * 2);
          ctx.fillStyle = PAL.barley;
          ctx.fill();
        }
      return;
    }
    case 'fishery': {
      if (o.water) ship(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, false);
      groundShadow(ctx, x, y, 0.5);
      wall(ctx, x - 4, y - 2, 0.38, 10, PAL.plaster);
      door(ctx, x - 4, y - 2, 0.38, 0.62, 7);
      hipRoof(ctx, x - 4, y - 12, 0.38, 5);
      ctx.strokeStyle = PAL.woodDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 6);
      ctx.lineTo(x + 8, y - 8);
      ctx.moveTo(x + 18, y + 1);
      ctx.lineTo(x + 18, y - 13);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(80,90,110,0.7)';
      ctx.lineWidth = 0.7;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 8, y - 7 + i * 3);
        ctx.quadraticCurveTo(x + 13, y - 6 + i * 3, x + 18, y - 12 + i * 3);
        ctx.stroke();
      }
      return;
    }
    case 'olivegrove': {
      diamond(ctx, x, y, 0.9, '#b9a36f');
      const spots: [number, number][] = [
        [-0.25, -0.25],
        [0.25, -0.25],
        [-0.25, 0.25],
        [0.25, 0.25],
      ];
      for (const [a, b] of spots) oliveTree(ctx, x + (a - b) * HW * 0.9, y + (a + b) * HH * 0.9 + 2, o.working ? t : 0);
      return;
    }
    case 'oilpress': {
      groundShadow(ctx, x, y, 0.7);
      wall(ctx, x - 3, y - 2, 0.55, 14, PAL.plasterWarm);
      door(ctx, x - 3, y - 2, 0.55, 0.3, 10);
      hipRoof(ctx, x - 3, y - 16, 0.55, 7);
      const a = o.working ? t * 2 : 0;
      ctx.beginPath();
      ctx.ellipse(x + 15, y + 4, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#b5ab9b';
      ctx.fill();
      ctx.fillStyle = '#d8d0c2';
      ctx.fillRect(x + 15 + Math.cos(a) * 3 - 2, y - 2 + Math.sin(a) * 1.5, 4, 6);
      amphora(ctx, x - 16, y + 6);
      amphora(ctx, x - 9, y + 9, 0.85);
      return;
    }
    case 'sawmill': {
      // carpenter's workshop: open shed with a sawing trestle
      groundShadow(ctx, x, y, 0.7);
      wall(ctx, x - 4, y - 3, 0.45, 14, PAL.plaster);
      door(ctx, x - 4, y - 3, 0.45, 0.35, 9);
      hipRoof(ctx, x - 4, y - 17, 0.45, 6);
      box(ctx, x + 12, y + 4, 0.08, 6, PAL.woodDark);
      box(ctx, x + 4, y + 8, 0.08, 6, PAL.woodDark);
      ctx.strokeStyle = '#8a5a34';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 1);
      ctx.lineTo(x + 15, y - 5);
      ctx.stroke();
      const saw = o.working ? Math.sin(t * 7) * 3 : 0;
      poly(ctx, [x + 8 + saw, y - 4, x + 16 + saw, y - 8, x + 16 + saw, y - 6, x + 8 + saw, y - 1], '#c8ccd0');
      logs(ctx, x - 18, y + 4);
      return;
    }
    case 'kiln': {
      groundShadow(ctx, x, y, 0.7);
      box(ctx, x, y + 2, 0.62, 4, '#b9ab92');
      dome(ctx, x - 2, y - 2, 15, PAL.ochre);
      ctx.beginPath();
      ctx.ellipse(x - 8, y + 1, 4, 5, 0, Math.PI, 0);
      ctx.fillStyle = o.working ? '#ffae42' : '#4a302a';
      ctx.fill();
      box(ctx, x + 6, y - 14, 0.1, 14, '#9c7451');
      if (o.working) smoke(ctx, x + 6, y - 30, t);
      amphora(ctx, x + 16, y + 7, 0.9);
      for (let i = 0; i < 2; i++) box(ctx, x + 18, y - 1 - i * 3, 0.16, 3, PAL.terracotta);
      return;
    }
    case 'harbor': {
      if (o.water) ship(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, true);
      box(ctx, x, y + 2, 0.85, 4, '#ddd3bf');
      ctx.strokeStyle = 'rgba(120,100,70,0.3)';
      ctx.lineWidth = 1;
      const k = 0.85;
      for (let i = 1; i < 5; i++) {
        const b = i / 5 - 0.5;
        const sx = x + (-0.5 - b) * HW * k;
        const sy = y - 2 + (-0.5 + b) * HH * k;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + HW * k, sy + HH * k);
        ctx.stroke();
      }
      amphora(ctx, x - 10, y, 0.9);
      amphora(ctx, x - 4, y + 3, 0.8);
      amphora(ctx, x + 6, y - 1, 0.85);
      box(ctx, x + 14, y + 2, 0.06, 5, '#5a4a3c');
      return;
    }
    case 'storehouse': {
      // long storehouse with a wide door, sacks and amphorae waiting outside
      groundShadow(ctx, x, y, 0.75);
      wall(ctx, x - 2, y - 3, 0.6, 13, PAL.plasterWarm);
      leftRect(ctx, x - 2, y - 3, 0.6, 0.35, 0.65, 0, 9.5, shade(PAL.limestone, 0.95));
      leftRect(ctx, x - 2, y - 3, 0.6, 0.38, 0.62, 0, 8.5, PAL.woodDark);
      rightRect(ctx, x - 2, y - 3, 0.6, 0.3, 0.42, 8, 10.5, '#3b3430');
      rightRect(ctx, x - 2, y - 3, 0.6, 0.62, 0.74, 8, 10.5, '#3b3430');
      hipRoof(ctx, x - 2, y - 16, 0.6, 6);
      for (const [dx, dy] of [
        [-17, 7],
        [-12, 9.5],
      ])
        sack(ctx, x + dx, y + dy);
      amphora(ctx, x + 14, y + 6, 0.8);
      amphora(ctx, x + 19, y + 3, 0.7);
      box(ctx, x + 9, y + 10, 0.12, 5, PAL.wood);
      return;
    }
    case 'mine': {
      // hillside with a timbered adit, a heap of ore and a hand cart
      groundShadow(ctx, x, y, 0.8);
      pyramid(ctx, x - 2, y - 1, 0.78, 20, '#bfb29e');
      poly(ctx, [x - 16, y + 1, x - 6, y + 6, x - 6, y - 6, x - 16, y - 10], '#a99c87');
      poly(ctx, [x - 14, y + 1.5, x - 8, y + 4.5, x - 8, y - 4, x - 14, y - 7], '#2b2420');
      ctx.strokeStyle = PAL.woodDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 15, y + 1.5);
      ctx.lineTo(x - 15, y - 8);
      ctx.lineTo(x - 7, y - 4.5);
      ctx.lineTo(x - 7, y + 5);
      ctx.stroke();
      for (const [dx, dy, c] of [
        [4, 6, '#7a5a46'],
        [8, 4, '#8a6a55'],
        [6, 2, '#6d4f3e'],
        [10, 7, '#8a6a55'],
      ] as [number, number, string][])
        circle(ctx, x + dx, y + dy, 3, c);
      circle(ctx, x + 6, y + 4, 0.9, '#4fa08a');
      circle(ctx, x + 9.5, y + 6, 0.8, '#4fa08a');
      box(ctx, x + 18, y + 2, 0.14, 4, PAL.wood);
      circle(ctx, x + 16, y + 4, 2, PAL.woodDark);
      if (o.working) circle(ctx, x - 11, y - 2, 1.1 + Math.sin(t * 6) * 0.3, '#ffb347');
      return;
    }
    case 'papermaker': {
      // reed beds by the water, sheets of papyrus drying on a rack, a small workshop
      groundShadow(ctx, x, y, 0.7);
      diamond(ctx, x + 8, y + 4, 0.42, '#7fa36a');
      for (let i = 0; i < 9; i++) {
        const rx = x + 2 + (i % 3) * 5 + Math.floor(i / 3) * 1.5;
        const ry = y + 2 + Math.floor(i / 3) * 3;
        const sway = o.working ? Math.sin(t * 1.6 + i) * 0.8 : 0;
        ctx.strokeStyle = i % 2 ? '#5f8f4a' : '#6f9e55';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + sway, ry - 11);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(rx + sway, ry - 12, 2.2, 1.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#8bb46a';
        ctx.fill();
      }
      wall(ctx, x - 10, y - 4, 0.3, 10, PAL.plasterWarm);
      door(ctx, x - 10, y - 4, 0.3, 0.6, 6);
      hipRoof(ctx, x - 10, y - 14, 0.3, 4);
      // drying rack
      ctx.strokeStyle = PAL.woodDark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 8);
      ctx.lineTo(x - 20, y - 4);
      ctx.moveTo(x - 6, y + 13);
      ctx.lineTo(x - 6, y + 1);
      ctx.moveTo(x - 20, y - 3);
      ctx.lineTo(x - 6, y + 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const sx = x - 18.5 + i * 4.5;
        const sy = y - 2 + i * 1.6;
        poly(ctx, [sx, sy, sx + 3.6, sy + 1.3, sx + 3.6, sy + 6.3, sx, sy + 5], '#f1e2b8');
      }
      return;
    }
    case 'foundry': {
      // smelting furnace with a tall chimney, bellows and bronze ingots
      groundShadow(ctx, x, y, 0.7);
      wall(ctx, x - 4, y - 3, 0.45, 11, '#cfc3ad');
      hipRoof(ctx, x - 4, y - 14, 0.45, 5);
      box(ctx, x + 9, y - 1, 0.2, 19, '#b4835a');
      box(ctx, x + 9, y - 20, 0.24, 2.5, '#8a5f40');
      if (o.working) smoke(ctx, x + 9, y - 27, t);
      // furnace mouth
      ctx.beginPath();
      ctx.ellipse(x - 9, y + 1, 3.5, 4.5, 0, Math.PI, 0);
      ctx.fillStyle = o.working ? (Math.sin(t * 9) > 0 ? '#ffae42' : '#ff8c2a') : '#4a302a';
      ctx.fill();
      // oxhide ingots
      for (let i = 0; i < 3; i++) {
        const ix = x + 12 + (i % 2) * 2;
        const iy = y + 9 - i * 2.2;
        poly(ctx, [ix - 5, iy, ix, iy - 2, ix + 5, iy, ix, iy + 2], i % 2 ? '#b77a32' : '#c98b3c');
      }
      // anvil
      box(ctx, x - 17, y + 8, 0.08, 4, '#5a5a60');
      poly(ctx, [x - 21, y + 3, x - 13, y + 3, x - 14, y + 5, x - 20, y + 5], '#6d6d74');
      return;
    }
    case 'scriptorium': {
      // a quiet house of scribes: portico, tiled roof, scroll racks inside
      groundShadow(ctx, x, y, 0.7);
      wall(ctx, x + 2, y - 4, 0.5, 15, PAL.plaster);
      rightRect(ctx, x + 2, y - 4, 0.5, 0.25, 0.4, 8, 12, '#3b3430');
      rightRect(ctx, x + 2, y - 4, 0.5, 0.6, 0.75, 8, 12, '#3b3430');
      leftRect(ctx, x + 2, y - 4, 0.5, 0.15, 0.85, 1, 11, '#6e4a2f');
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          const u = 0.22 + i * 0.18;
          const px = x + 2 - 16 + u * 16;
          const py = y - 4 + u * 8 - 3 - j * 3;
          circle(ctx, px, py, 1.2, '#f1e2b8');
        }
      colonnade(ctx, x + 2, y - 1, 0.62, 15, 3, 'left');
      hipRoof(ctx, x + 2, y - 19, 0.64, 6);
      amphora(ctx, x + 18, y + 6, 0.65);
      return;
    }
    case 'school': {
      // small stoa where a teacher reads to pupils seated on benches
      groundShadow(ctx, x, y, 0.8);
      diamond(ctx, x, y + 1, 0.8, '#e2d6bf');
      wall(ctx, x + 4, y - 6, 0.5, 13, PAL.plasterWarm);
      door(ctx, x + 4, y - 6, 0.5, 0.5, 9);
      colonnade(ctx, x + 4, y - 2, 0.62, 13, 3, 'left');
      hipRoof(ctx, x + 4, y - 19, 0.62, 6);
      // benches with pupils
      for (let i = 0; i < 2; i++) {
        const bx = x - 14 + i * 9;
        const by = y + 6 + i * 4.5;
        poly(ctx, [bx - 5, by, bx + 3, by + 4, bx + 3, by + 5.5, bx - 5, by + 1.5], PAL.wood);
        drawPerson(ctx, bx - 1, by + 1, o.working ? t : 0, i + 2, 'idle');
      }
      // wax tablet on an easel
      ctx.strokeStyle = PAL.woodDark;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 10);
      ctx.lineTo(x + 16, y + 1);
      ctx.moveTo(x + 19, y + 10);
      ctx.lineTo(x + 17, y + 1);
      ctx.stroke();
      poly(ctx, [x + 13, y - 3, x + 20, y - 1, x + 20, y + 4, x + 13, y + 2], '#9c7451');
      poly(ctx, [x + 14, y - 2, x + 19, y - 0.5, x + 19, y + 3, x + 14, y + 1.5], '#e0c48c');
      return;
    }
    case 'academy': {
      // marble hall with a colonnade, an olive grove and a philosopher's statue
      groundShadow(ctx, x, y, 0.95);
      box(ctx, x, y + 1, 0.9, 3, PAL.marbleShade);
      wall(ctx, x + 3, y - 5, 0.55, 18, PAL.marble);
      colonnade(ctx, x + 3, y - 2, 0.72, 17, 4, 'both');
      hipRoof(ctx, x + 3, y - 22, 0.74, 8);
      oliveTree(ctx, x - 20, y + 4, o.working ? t : 0, 0.7);
      oliveTree(ctx, x - 10, y + 10, o.working ? t : 0, 0.6);
      statue(ctx, x + 16, y + 9);
      return;
    }
    case 'lighthouse': {
      // beacon tower with a fire brazier
      groundShadow(ctx, x, y, 0.55);
      box(ctx, x, y, 0.5, 8, PAL.marbleShade);
      box(ctx, x, y - 8, 0.38, 20, PAL.marble);
      box(ctx, x, y - 28, 0.3, 16, PAL.marble);
      leftRect(ctx, x, y - 8, 0.38, 0.4, 0.6, 8, 14, '#3b3430');
      leftRect(ctx, x, y - 28, 0.3, 0.4, 0.6, 6, 11, '#3b3430');
      const top = y - 44;
      box(ctx, x, top, 0.34, 3, PAL.blackFigure);
      const f = 1 + Math.sin(t * 12) * 0.15;
      if (o.working) {
        const glow = ctx.createRadialGradient(x, top - 8, 0, x, top - 8, 30);
        glow.addColorStop(0, 'rgba(255,200,90,0.5)');
        glow.addColorStop(1, 'rgba(255,200,90,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 30, top - 38, 60, 60);
        poly(ctx, [x - 6, top - 3, x + 6, top - 3, x + Math.sin(t * 9) * 2, top - 18 * f], '#ff8c2a');
        poly(ctx, [x - 3, top - 3, x + 3, top - 3, x + Math.sin(t * 11), top - 10 * f], '#ffe066');
      }
      return;
    }
  }
}

function drawAgora(ctx: Ctx, x: number, y: number, t: number, stage: number) {
  if (stage === 0) {
    // settlers' camp: striped tent + campfire
    groundShadow(ctx, x - 4, y - 2, 0.5);
    pyramid(ctx, x - 5, y - 2, 0.5, 26, '#f3ead8');
    for (let i = 0; i < 3; i++) {
      const u = 0.15 + i * 0.3;
      poly(ctx, [x - 5 - 16 + u * 16, y - 2 + u * 8, x - 5 - 16 + (u + 0.12) * 16, y - 2 + (u + 0.12) * 8, x - 5, y - 28], 'rgba(207,106,67,0.85)');
    }
    poly(ctx, [x - 5, y - 2 + 8, x - 1, y - 2 + 6, x - 5, y - 18], '#5a4434');
    logs(ctx, x + 12, y + 6);
    const f = 1 + Math.sin(t * 14) * 0.15;
    poly(ctx, [x + 10, y + 5, x + 18, y + 5, x + 14 + Math.sin(t * 9), y - 9 * f], '#ff8c2a');
    poly(ctx, [x + 12, y + 5, x + 16, y + 5, x + 14 + Math.sin(t * 11), y - 3 * f], '#ffe066');
    return;
  }
  if (stage === 1) {
    // megaron: hall with a two-column porch
    groundShadow(ctx, x, y, 0.7);
    box(ctx, x + 2, y - 1, 0.5, 16, PAL.plaster);
    leftRect(ctx, x + 2, y - 1, 0.5, 0.35, 0.65, 0, 10, PAL.woodDark);
    colonnade(ctx, x, y, 0.68, 16, 2, 'left');
    gable(ctx, x, y - 16, 0.68, 10, PAL.terracotta, PAL.marble);
    return;
  }
  if (stage === 2) {
    // agora with a stoa and a bronze statue
    groundShadow(ctx, x, y, 0.85);
    box(ctx, x + 3, y - 2, 0.6, 15, PAL.plasterWarm);
    colonnade(ctx, x, y, 0.8, 15, 5, 'left');
    gable(ctx, x, y - 15, 0.8, 9, PAL.terracotta, PAL.marble);
    statue(ctx, x + 18, y + 8);
    return;
  }
  // stage 3+: marble temple on a stepped base, painted frieze, tiled roof
  groundShadow(ctx, x, y, 1);
  box(ctx, x, y, 0.95, 3, PAL.marbleShade);
  box(ctx, x, y - 3, 0.88, 3, '#e8e2d6');
  const base = y - 6;
  box(ctx, x, base, 0.6, 24, PAL.plasterWarm);
  colonnade(ctx, x, base, 0.82, 24, 4);
  const top = base - 24;
  box(ctx, x, top, 0.86, 5, PAL.marble);
  leftRect(ctx, x, top, 0.86, 0, 1, 1.5, 3.5, PAL.aegean);
  rightRect(ctx, x, top, 0.86, 0, 1, 1.5, 3.5, PAL.terracottaDark);
  gable(ctx, x, top - 5, 0.86, 10, PAL.terracotta, PAL.marble);
  flag(ctx, x + 14, top - 14, 10, PAL.aegean, t);
}

// ---------------- people ----------------

const TUNICS = [PAL.plaster, PAL.terracotta, PAL.aegean, PAL.ochre, PAL.olive, '#b9a1c9'];
const SKIN = ['#e9c39b', '#d6a57a', '#b98458'];

/** A tiny citizen in a chiton. (x, y) is where the feet touch the ground. */
export function drawPerson(ctx: Ctx, x: number, y: number, t: number, variant: number, mode: 'walk' | 'work' | 'idle') {
  const step = mode === 'walk' ? Math.sin(t * 10 + variant) * 1.6 : 0;
  const bob = mode === 'work' ? Math.abs(Math.sin(t * 5 + variant)) * 1.5 : 0;
  ctx.fillStyle = 'rgba(60,50,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y, 3, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4f3a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - 0.8, y - 3);
  ctx.lineTo(x - 0.8 + step, y);
  ctx.moveTo(x + 0.8, y - 3);
  ctx.lineTo(x + 0.8 - step, y);
  ctx.stroke();
  const top = y - 3 - bob;
  poly(ctx, [x - 2.6, top, x + 2.6, top, x + 1.7, top - 5.5, x - 1.7, top - 5.5], TUNICS[variant % TUNICS.length]);
  if (mode === 'work') {
    // raised arm with a tool
    const a = Math.sin(t * 5 + variant) * 0.8;
    ctx.strokeStyle = PAL.woodDark;
    ctx.beginPath();
    ctx.moveTo(x + 1.5, top - 4.5);
    ctx.lineTo(x + 4 + a, top - 7.5);
    ctx.stroke();
  }
  circle(ctx, x, top - 7.3, 1.9, SKIN[variant % SKIN.length]);
  ctx.fillStyle = '#3a2c25';
  ctx.fillRect(x - 1.8, top - 9.4, 3.6, 1.3);
}

// ---------------- carriers ----------------

/** Four-legged animal facing right, standing on (0, 0) of the current transform. */
function animal(ctx: Ctx, t: number, kind: 'donkey' | 'ox' | 'horse') {
  const look = {
    donkey: { body: '#8d8a86', len: 9, h: 7, leg: 4, head: 2.6, pace: 11 },
    ox: { body: '#8a5a3a', len: 11, h: 8, leg: 3.5, head: 3, pace: 7 },
    horse: { body: '#9a5b34', len: 11, h: 9.5, leg: 5, head: 2.8, pace: 14 },
  }[kind];
  const s = Math.sin(t * look.pace);
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0, look.len * 0.6, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shade(look.body, 0.7);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (const [lx, ph] of [
    [-look.len / 2 + 1.5, 1],
    [look.len / 2 - 1.5, -1],
  ]) {
    ctx.moveTo(lx, -look.leg);
    ctx.lineTo(lx + s * ph * 1.4, 0);
    ctx.moveTo(lx + 1, -look.leg);
    ctx.lineTo(lx + 1 - s * ph * 1.4, 0);
  }
  ctx.stroke();
  const top = -look.leg - (look.h - look.leg);
  ctx.beginPath();
  ctx.ellipse(0, (top - look.leg) / 2, look.len / 2, (look.h - look.leg) / 2 + 0.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = look.body;
  ctx.fill();
  // neck and head
  const hx = look.len / 2 + 1.5;
  const hy = top - 2 - (kind === 'horse' ? 2 : 0);
  poly(ctx, [look.len / 2 - 2.5, top + 0.5, look.len / 2 - 0.5, top + 2.5, hx + 1, hy + 1.5, hx - 1, hy - 1], look.body);
  ctx.beginPath();
  ctx.ellipse(hx + 1.2, hy + 0.6, look.head, look.head * 0.65, 0.5, 0, Math.PI * 2);
  ctx.fillStyle = look.body;
  ctx.fill();
  ctx.strokeStyle = shade(look.body, 0.65);
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (kind === 'donkey') {
    ctx.moveTo(hx - 0.5, hy - 1);
    ctx.lineTo(hx - 1.5, hy - 5);
    ctx.moveTo(hx + 0.5, hy - 1);
    ctx.lineTo(hx + 0.5, hy - 5);
  } else if (kind === 'ox') {
    ctx.strokeStyle = '#efe6d2';
    ctx.moveTo(hx - 1.5, hy - 1);
    ctx.quadraticCurveTo(hx - 2, hy - 4, hx, hy - 4.5);
    ctx.moveTo(hx + 0.5, hy - 1);
    ctx.quadraticCurveTo(hx + 1, hy - 4, hx + 3, hy - 4);
  } else {
    ctx.strokeStyle = '#3a2c25';
    ctx.lineWidth = 1.6;
    ctx.moveTo(look.len / 2 - 2, top);
    ctx.lineTo(hx - 1.5, hy - 1.5);
  }
  ctx.stroke();
  // tail
  ctx.strokeStyle = shade(look.body, 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-look.len / 2, top + 1);
  ctx.quadraticCurveTo(-look.len / 2 - 2, top + 3 + s, -look.len / 2 - 1.5, top + 5);
  ctx.stroke();
}

/** Two-wheeled cart facing right on (0, 0), with the cargo icon inside. */
function cart(ctx: Ctx, t: number, x: number, cargo: CanvasImageSource | null) {
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, 0, 7, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 5, -5);
  ctx.lineTo(x + 12, -5.5);
  ctx.stroke();
  if (cargo) ctx.drawImage(cargo, x - 5, -15, 10, 10);
  poly(ctx, [x - 7, -9, x + 6, -9, x + 5, -4, x - 6, -4], PAL.wood);
  poly(ctx, [x - 7, -9, x + 6, -9, x + 6, -8, x - 7, -8], shade(PAL.wood, 1.2));
  circle(ctx, x - 1, -3.5, 3.5, PAL.woodDark);
  circle(ctx, x - 1, -3.5, 2.3, '#c9a774');
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 0.9;
  const a = t * 6 + x;
  ctx.beginPath();
  for (let i = 0; i < 2; i++) {
    const r = a + (i * Math.PI) / 2;
    ctx.moveTo(x - 1 - Math.cos(r) * 2.3, -3.5 - Math.sin(r) * 2.3);
    ctx.lineTo(x - 1 + Math.cos(r) * 2.3, -3.5 + Math.sin(r) * 2.3);
  }
  ctx.stroke();
}

/**
 * Someone hauling goods along a road. tier 0: porter with the load on the head,
 * 1: pack donkey led on foot, 2: ox cart, 3: horse cart. `flip` faces left.
 */
export function drawCarrier(ctx: Ctx, x: number, y: number, t: number, tier: number, variant: number, flip: boolean, cargo: CanvasImageSource | null) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  if (tier === 0) {
    drawPerson(ctx, 0, 0, t, variant, 'walk');
    if (cargo) ctx.drawImage(cargo, -4.5, -23, 9, 9);
  } else if (tier === 1) {
    drawPerson(ctx, 8, 1.5, t, variant, 'walk');
    animal(ctx, t, 'donkey');
    if (cargo) {
      ctx.drawImage(cargo, -4.5, -12, 9, 9);
      ctx.fillStyle = '#b29a6c';
      ctx.fillRect(-3.5, -6, 3, 4);
    }
  } else {
    cart(ctx, t, -9, cargo);
    animal(ctx, t, tier === 2 ? 'ox' : 'horse');
    if (tier === 2) drawPerson(ctx, 5, 2, t, variant, 'walk');
    else {
      // driver sitting on the cart
      circle(ctx, -6, -14.5, 1.9, SKIN[variant % SKIN.length]);
      poly(ctx, [-8.5, -9, -3.5, -9, -4.3, -13, -7.7, -13], TUNICS[variant % TUNICS.length]);
    }
  }
  ctx.restore();
}
