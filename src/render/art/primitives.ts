// Isometric drawing primitives and the shared palette: boxes, roofs, walls and small effects.

export const HW = 32; // half tile width
export const HH = 16; // half tile height

export type Ctx = CanvasRenderingContext2D;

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
  thatch: '#cdb071',
  rubble: '#9a9184',
};

export const shadeCache = new Map<string, string>();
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

/** A point `u` px toward the bottom right and `v` px toward the top right of (x, y) on the ground; a tile reaches 16 px each way. */
export const at = (x: number, y: number, u: number, v: number): [number, number] => [x + u + v, y + (u - v) / 2];

/** Upright panel facing the bottom left, from u0 to u1 at depth v, between heights h0 and h1. */
export function panelLeft(ctx: Ctx, x: number, y: number, u0: number, u1: number, v: number, h0: number, h1: number, color: string) {
  const [ax, ay] = at(x, y, u0, v);
  const [bx, by] = at(x, y, u1, v);
  poly(ctx, [ax, ay - h0, bx, by - h0, bx, by - h1, ax, ay - h1], color);
}

/** Upright panel facing the bottom right, from v0 to v1 at u, between heights h0 and h1. */
export function panelRight(ctx: Ctx, x: number, y: number, u: number, v0: number, v1: number, h0: number, h1: number, color: string) {
  const [ax, ay] = at(x, y, u, v0);
  const [bx, by] = at(x, y, u, v1);
  poly(ctx, [ax, ay - h0, bx, by - h0, bx, by - h1, ax, ay - h1], color);
}

/** Isometric box standing on ground point (x, y), footprint scale k, height h. */
export function box(ctx: Ctx, x: number, y: number, k: number, h: number, color: string) {
  const hw = HW * k;
  const hh = HH * k;
  poly(ctx, [x - hw, y, x, y + hh, x, y + hh - h, x - hw, y - h], shade(color, 0.9));
  poly(ctx, [x, y + hh, x + hw, y, x + hw, y - h, x, y + hh - h], shade(color, 0.72));
  poly(ctx, [x, y - hh - h, x + hw, y - h, x, y + hh - h, x - hw, y - h], shade(color, 1.06));
}

/** Stone block `a` px half long towards the bottom right and `b` px half deep towards the top right. */
export function block(ctx: Ctx, x: number, y: number, a: number, b: number, h: number, color: string) {
  const left = [x - a - b, y - a / 2 + b / 2];
  const front = [x + a - b, y + a / 2 + b / 2];
  const right = [x + a + b, y + a / 2 - b / 2];
  const back = [x - a + b, y - a / 2 - b / 2];
  const up = (p: number[]) => [p[0], p[1] - h];
  poly(ctx, [...left, ...front, ...up(front), ...up(left)], shade(color, 0.94));
  poly(ctx, [...front, ...right, ...up(right), ...up(front)], shade(color, 0.74));
  poly(ctx, [...up(left), ...up(front), ...up(right), ...up(back)], shade(color, 1.06));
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
export function dome(ctx: Ctx, x: number, y: number, r: number, color: string) {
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

/** Round block standing on (x, y), radius r0 at the foot and r1 at the top: drums, flues, millstones. */
export function drum(ctx: Ctx, x: number, y: number, r0: number, r1: number, h: number, color: string) {
  // where the shaded side begins, as a share of the radius
  const edge = 0.15;
  const side = (from: number, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(x + from * r1, y - h);
    ctx.lineTo(x + r1, y - h);
    ctx.lineTo(x + r0, y);
    ctx.ellipse(x, y, r0, r0 * 0.5, 0, 0, Math.acos(from));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  side(-1, shade(color, 0.95));
  side(edge, shade(color, 0.74));
  disc(ctx, x, y - h, r1, shade(color, 1.1));
}

/** Circle lying flat on the ground or on top of a drum. */
export function disc(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Rectangle on the left (front-left) face of a box. u: 0..1 along the face, v: pixels up. */
export function leftRect(ctx: Ctx, x: number, y: number, k: number, u0: number, u1: number, v0: number, v1: number, c: string) {
  const hw = HW * k;
  const hh = HH * k;
  const P = (u: number, v: number) => [x - hw + u * hw, y + u * hh - v];
  poly(ctx, [...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1)], c);
}
export function rightRect(ctx: Ctx, x: number, y: number, k: number, u0: number, u1: number, v0: number, v1: number, c: string) {
  const hw = HW * k;
  const hh = HH * k;
  const P = (u: number, v: number) => [x + u * hw, y + hh - u * hh - v];
  poly(ctx, [...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1)], c);
}

/** Small dark window on the left face. */
export function window_(ctx: Ctx, x: number, y: number, k: number, u: number, v: number) {
  leftRect(ctx, x, y, k, u - 0.06, u + 0.06, v, v + 5, '#3b3430');
}

/** Low hipped roof of terracotta tiles with overhanging eaves and antefixes along the front edges. */
export function hipRoof(ctx: Ctx, x: number, y: number, k: number, rh: number, color: string = PAL.terracotta) {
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

/** Mono-pitch (lean-to) roof: low eaves at (x, y) along the front edges, the back edge raised by `rise`. */
export function shedRoof(ctx: Ctx, x: number, y: number, k: number, rise: number, color: string) {
  const hw = HW * k;
  const hh = HH * k;
  poly(ctx, [x - hw, y, x, y + hh, x, y + hh + 2, x - hw, y + 2], shade(color, 0.6));
  poly(ctx, [x, y + hh, x + hw, y - rise, x + hw, y - rise + 2, x, y + hh + 2], shade(color, 0.48));
  poly(ctx, [x - hw, y, x, y + hh, x + hw, y - rise, x, y - hh - rise], color);
  ctx.strokeStyle = shade(color, 0.8);
  ctx.lineWidth = 0.8;
  for (let i = 1; i < 5; i++) {
    const u = i / 5;
    ctx.beginPath();
    ctx.moveTo(x - hw + u * hw, y + u * hh);
    ctx.lineTo(x + u * hw, y - hh - rise + u * hh);
    ctx.stroke();
  }
}

/** Open-sided work shelter: corner posts on footprint k at ground (x, y) carrying a lean-to roof `h` px up. */
export function openShed(ctx: Ctx, x: number, y: number, k: number, h: number, rise: number, roof: string) {
  const hw = HW * k;
  const hh = HH * k;
  ctx.fillStyle = PAL.woodDark;
  ctx.fillRect(x - hw, y - h, 2, h);
  ctx.fillRect(x - 1, y + hh - h, 2, h);
  ctx.fillRect(x + hw - 2, y - h - rise, 2, h + rise);
  shedRoof(ctx, x, y - h, k, rise, roof);
}

/** Plastered wall block on a rubble-stone socle. */
export function wall(ctx: Ctx, x: number, y: number, k: number, h: number, color: string) {
  box(ctx, x, y, k, h, color);
  leftRect(ctx, x, y, k, 0, 1, 0, 3, shade(PAL.limestone, 0.86));
  rightRect(ctx, x, y, k, 0, 1, 0, 3, shade(PAL.limestone, 0.66));
}

/** Doorway on the left face, with a lintel. */
export function door(ctx: Ctx, x: number, y: number, k: number, u: number, h = 8) {
  leftRect(ctx, x, y, k, u - 0.1, u + 0.1, 0, h + 1.5, shade(PAL.limestone, 0.95));
  leftRect(ctx, x, y, k, u - 0.08, u + 0.08, 0, h, PAL.woodDark);
}

export function circle(ctx: Ctx, x: number, y: number, r: number, c: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = c;
  ctx.fill();
}

/** Stroke through the points: ropes, beams, logs. */
export function line(ctx: Ctx, width: number, color: string, pts: number[]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}

export function groundShadow(ctx: Ctx, x: number, y: number, k: number) {
  ctx.fillStyle = 'rgba(60,50,20,0.16)';
  diamondPath(ctx, x + 2, y + 2, k);
  ctx.fill();
}

export function smoke(ctx: Ctx, x: number, y: number, t: number) {
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.45 + i / 4) % 1;
    ctx.globalAlpha = (1 - p) * 0.5;
    circle(ctx, x + Math.sin(p * 5 + i) * 3 + p * 8, y - p * 34, 3 + p * 6, '#efe9df');
  }
  ctx.globalAlpha = 1;
}

export function flag(ctx: Ctx, x: number, y: number, h: number, color: string, t: number) {
  ctx.strokeStyle = '#5a4434';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  const w = Math.sin(t * 4 + x) * 2;
  poly(ctx, [x, y - h, x + 13, y - h + 4 + w, x, y - h + 8], color);
}
