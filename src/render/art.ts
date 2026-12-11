// Procedural isometric art: every sprite is drawn with canvas primitives, no image assets.
import type { BuildingId, NodeType } from '../game/defs';

export const HW = 32; // half tile width
export const HH = 16; // half tile height

type Ctx = CanvasRenderingContext2D;

/** Mediterranean palette shared by all sprites. */
export const PAL = {
  plaster: '#f7f1e3',
  plasterWarm: '#f1e2c6',
  terracotta: '#cf6a43',
  terracottaDark: '#a9502f',
  ochre: '#dca86a',
  limestone: '#e2d6bf',
  shutter: '#5e8f5b',
  door: '#3f6fa8',
  wood: '#9a6a43',
  woodDark: '#6e4a2f',
  pine: '#3f7d3c',
  pineLight: '#58994d',
  cypress: '#2f6a3e',
  olive: '#97ad74',
  oliveDark: '#7a9160',
  lemon: '#f4d43e',
  sea: '#2b8fc4',
  boatBlue: '#3d78b8',
  boatRed: '#c9483b',
};

export type ArtStyle = 'diorama' | 'storybook' | 'pixel' | 'flat';
export const ART_STYLES: { id: ArtStyle; name: string }[] = [
  { id: 'diorama', name: 'Diorama' },
  { id: 'storybook', name: 'Storybook' },
  { id: 'pixel', name: 'Pixel art' },
  { id: 'flat', name: 'Flat' },
];

/** Global look settings read by every sprite. */
export const look = { style: 'diorama' as ArtStyle, outline: null as string | null, flat: false };

export function setArtStyle(style: ArtStyle) {
  look.style = style;
  look.outline = style === 'storybook' ? 'rgba(62,42,30,0.8)' : null;
  look.flat = style === 'flat';
  shadeCache.clear();
}

/** Fill the current path, adding an ink outline in the storybook style (not on shadows/translucent fills). */
export function fillOut(ctx: Ctx) {
  ctx.fill();
  if (look.outline && ctx.globalAlpha === 1 && !String(ctx.fillStyle).startsWith('rgba')) {
    ctx.strokeStyle = look.outline;
    ctx.lineWidth = 0.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

const shadeCache = new Map<string, string>();
export function shade(hex: string, f: number): string {
  // Flat style: only three tones per color (top, lit side, shaded side).
  if (look.flat) f = f >= 0.97 ? 1 : f >= 0.84 ? 0.9 : 0.78;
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
  fillOut(ctx);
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
  fillOut(ctx);
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.bezierCurveTo(x - r, y - r * 1.35, x + r * 0.2, y - r * 1.3, x + r * 0.15, y + r * 0.5);
  ctx.ellipse(x, y, r, r * 0.5, 0, Math.PI * 0.45, Math.PI);
  ctx.fillStyle = shade(color, 1);
  fillOut(ctx);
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

/** Window with green shutters on the left face. */
function shutteredWindow(ctx: Ctx, x: number, y: number, k: number, u: number, v: number) {
  leftRect(ctx, x, y, k, u - 0.07, u + 0.07, v, v + 6, '#3b4a5a');
  leftRect(ctx, x, y, k, u - 0.15, u - 0.07, v, v + 6, PAL.shutter);
  leftRect(ctx, x, y, k, u + 0.07, u + 0.15, v, v + 6, PAL.shutter);
}

function circle(ctx: Ctx, x: number, y: number, r: number, c: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = c;
  fillOut(ctx);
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

function amphora(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y - 5 * s, 3.5 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAL.terracotta;
  fillOut(ctx);
  ctx.fillStyle = PAL.terracottaDark;
  ctx.fillRect(x - 1.5 * s, y - 12 * s, 3 * s, 3 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x - 2 * s, y - 7 * s, 1.2 * s, 4 * s);
}

/** Traditional wooden fishing boat. */
function boat(ctx: Ctx, x: number, y: number, t: number, sail: boolean) {
  const by = y + Math.sin(t * 2 + x) * 1.5;
  poly(ctx, [x - 13, by - 5, x + 13, by - 5, x + 9, by + 3, x - 9, by + 3], PAL.boatBlue);
  poly(ctx, [x - 13, by - 5, x + 13, by - 5, x + 12, by - 3, x - 12, by - 3], '#f6f1e4');
  poly(ctx, [x - 10, by - 1, x + 10, by - 1, x + 9, by + 1, x - 9, by + 1], PAL.boatRed);
  if (sail) {
    ctx.strokeStyle = PAL.woodDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, by - 5);
    ctx.lineTo(x, by - 24);
    ctx.stroke();
    poly(ctx, [x + 1, by - 23, x + 1, by - 7, x + 11, by - 8], '#f3e6c8');
  }
}

// ---------------- resource nodes ----------------

export function drawNode(ctx: Ctx, type: NodeType, x: number, y: number, rnd: number, wob: number, t: number) {
  x += (rnd - 0.5) * 8;
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 12, 5.5, 0, 0, Math.PI * 2);
  fillOut(ctx);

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
      fillOut(ctx);
      ctx.beginPath();
      ctx.ellipse(x - 2 + sway * 0.6, y - 23 * s, 2.5 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade(PAL.cypress, 1.25);
      fillOut(ctx);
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
      fillOut(ctx);
      ctx.beginPath();
      ctx.ellipse(x + sway - 2, y - 28.5 * s, 11 * s, 4.2 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.pineLight;
      fillOut(ctx);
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
    poly(ctx, [x - 12 + j, y, x - 9 + j, y - 9, x - 2, y - 13, x + 8, y - 10, x + 12, y - 2, x + 6, y + 3, x - 6, y + 3], '#c7bba5');
    poly(ctx, [x - 9 + j, y - 9, x - 2, y - 13, x + 8, y - 10, x + 2, y - 5, x - 6, y - 5], '#eae2d2');
    if (rnd > 0.5) poly(ctx, [x + 9, y + 4, x + 11, y - 1, x + 16, y - 1, x + 17, y + 4], '#b9ad97');
  } else {
    // lemon tree
    const j = wob * 0.6;
    ctx.fillStyle = '#7a5134';
    ctx.fillRect(x - 1.5, y - 7, 3, 7);
    circle(ctx, x - 5 + j, y - 10, 6.5, '#3f8a3e');
    circle(ctx, x + 5 + j, y - 10, 6.5, '#367d37');
    circle(ctx, x + j, y - 15, 7.5, '#4f9f48');
    for (const [dx, dy] of [
      [-5, -12],
      [3, -17],
      [6, -9],
      [-1, -8],
      [-3, -16],
    ])
      circle(ctx, x + dx + j, y + dy, 2, PAL.lemon);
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
      return drawHall(ctx, x, y, t, o.stage);
    case 'house': {
      groundShadow(ctx, x, y, 0.6);
      box(ctx, x, y, 0.55, 15, PAL.plaster);
      leftRect(ctx, x, y, 0.55, 0.6, 0.82, 0, 9, o.variant % 2 ? PAL.door : PAL.woodDark);
      shutteredWindow(ctx, x, y, 0.55, 0.3, 6);
      rightRect(ctx, x, y, 0.55, 0.4, 0.6, 6, 11, '#3b4a5a');
      if (o.variant % 3 === 2) {
        // flat roof terrace with a pergola and a potted plant
        box(ctx, x, y - 15, 0.55, 2, PAL.plasterWarm);
        ctx.strokeStyle = PAL.wood;
        ctx.lineWidth = 1.5;
        for (const dx of [-8, 8]) {
          ctx.beginPath();
          ctx.moveTo(x + dx, y - 17 + Math.abs(dx) / 4);
          ctx.lineTo(x + dx, y - 27 + Math.abs(dx) / 4);
          ctx.stroke();
        }
        poly(ctx, [x - 10, y - 27, x, y - 32, x + 10, y - 27, x, y - 22], 'rgba(120,150,70,0.85)');
        amphora(ctx, x + 2, y - 17, 0.7);
      } else {
        gable(ctx, x, y - 15, 0.55, 11, PAL.terracotta, PAL.plaster);
      }
      return;
    }
    case 'woodcutter': {
      groundShadow(ctx, x, y, 0.6);
      box(ctx, x - 2, y - 1, 0.45, 12, PAL.limestone);
      leftRect(ctx, x - 2, y - 1, 0.45, 0.5, 0.8, 0, 7, PAL.woodDark);
      gable(ctx, x - 2, y - 13, 0.45, 10, PAL.terracotta, PAL.limestone);
      logs(ctx, x + 13, y + 3);
      return;
    }
    case 'quarry': {
      diamond(ctx, x, y, 0.85, '#d8ccb4');
      diamond(ctx, x, y + 1, 0.6, '#b9ab92');
      box(ctx, x - 8, y + 2, 0.16, 6, '#efe7d8');
      box(ctx, x + 7, y + 3, 0.16, 6, '#e6dccb');
      box(ctx, x + 1, y - 3, 0.16, 9, '#f2ebdf');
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
      diamond(ctx, x, y + 1, 0.92, '#8a5a34');
      diamond(ctx, x, y, 0.88, '#a8703f');
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const a = (i + 0.5) / 4 - 0.5;
          const b = (j + 0.5) / 4 - 0.5;
          const px = x + (a - b) * HW * 0.88;
          const py = y + (a + b) * HH * 0.88;
          const sway = o.working ? Math.sin(t * 2 + i + j) : 0;
          circle(ctx, px + sway * 0.5, py - 4, 3.4, (i + j) % 2 ? '#4f9a3f' : '#5fae4a');
          circle(ctx, px + 1.5 + sway * 0.5, py - 4, 1.6, j % 2 ? '#e0452f' : '#f0c03a');
        }
      return;
    }
    case 'fishery': {
      if (o.water) boat(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, false);
      groundShadow(ctx, x, y, 0.5);
      box(ctx, x - 4, y - 2, 0.38, 11, PAL.plaster);
      leftRect(ctx, x - 4, y - 2, 0.38, 0.5, 0.8, 0, 7, PAL.door);
      pyramid(ctx, x - 4, y - 13, 0.42, 8, PAL.terracotta);
      // drying nets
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
      box(ctx, x - 3, y - 2, 0.55, 15, PAL.limestone);
      leftRect(ctx, x - 3, y - 2, 0.55, 0.15, 0.4, 0, 10, PAL.woodDark);
      gable(ctx, x - 3, y - 17, 0.55, 10, PAL.terracotta, PAL.limestone);
      // millstone
      const a = o.working ? t * 2 : 0;
      ctx.beginPath();
      ctx.ellipse(x + 15, y + 4, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#b5ab9b';
      fillOut(ctx);
      ctx.fillStyle = '#d8d0c2';
      ctx.fillRect(x + 15 + Math.cos(a) * 3 - 2, y - 2 + Math.sin(a) * 1.5, 4, 6);
      amphora(ctx, x - 16, y + 6);
      amphora(ctx, x - 9, y + 9, 0.85);
      return;
    }
    case 'sawmill': {
      groundShadow(ctx, x, y, 0.7);
      box(ctx, x, y, 0.6, 16, PAL.plasterWarm);
      leftRect(ctx, x, y, 0.6, 0.15, 0.45, 0, 9, PAL.woodDark);
      gable(ctx, x, y - 16, 0.6, 12, PAL.terracotta, PAL.plasterWarm);
      const cx = x + 13;
      const cy = y + 2;
      const a = o.working ? t * 8 : 0;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = '#d8dde2';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 6 : 8;
        const ang = (i / 16) * Math.PI * 2;
        ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r * 0.6);
      }
      ctx.closePath();
      fillOut(ctx);
      ctx.restore();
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
      fillOut(ctx);
      box(ctx, x + 6, y - 14, 0.1, 14, '#9c7451');
      if (o.working) smoke(ctx, x + 6, y - 30, t);
      // stacked roof tiles
      for (let i = 0; i < 3; i++) box(ctx, x + 16, y + 6 - i * 3, 0.18, 3, PAL.terracotta);
      return;
    }
    case 'harbor': {
      if (o.water) boat(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, true);
      box(ctx, x, y + 2, 0.85, 4, '#d6c7a8');
      ctx.strokeStyle = 'rgba(120,100,70,0.35)';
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
      box(ctx, x - 9, y - 3, 0.18, 7, '#c98f55');
      box(ctx, x - 3, y, 0.15, 6, '#b97e46');
      amphora(ctx, x + 8, y - 1, 0.8);
      // bollard
      box(ctx, x + 14, y + 2, 0.06, 5, '#5a4a3c');
      return;
    }
    case 'lighthouse': {
      groundShadow(ctx, x, y, 0.55);
      box(ctx, x, y, 0.5, 6, '#cbbfa8');
      const stripes = [PAL.plaster, PAL.terracotta, PAL.plaster, PAL.terracotta];
      stripes.forEach((c, i) => box(ctx, x, y - 6 - i * 11, 0.3, 11, c));
      const top = y - 6 - 44;
      box(ctx, x, top, 0.34, 3, '#3d3d46');
      const glow = 0.6 + Math.sin(t * 3) * 0.2;
      circle(ctx, x, top - 9, 5, `rgba(255,226,120,${glow})`);
      pyramid(ctx, x, top - 14, 0.3, 9, '#2f3a4a');
      if (o.working) {
        ctx.save();
        ctx.globalAlpha = 0.16;
        const ang = t * 1.1;
        const dx = Math.cos(ang) * 140;
        const dy = Math.sin(ang) * 50;
        poly(ctx, [x, top - 9, x + dx - dy * 0.25, top - 9 + dy + dx * 0.08, x + dx + dy * 0.25, top - 9 + dy - dx * 0.08], '#fff3b0');
        ctx.restore();
      }
      return;
    }
  }
}

/** Bell tower (campanile) standing on (x, y). */
function campanile(ctx: Ctx, x: number, y: number, h: number) {
  box(ctx, x, y, 0.24, h, '#e0b27a');
  leftRect(ctx, x, y, 0.24, 0.3, 0.7, h - 12, h - 4, '#4b3a30');
  rightRect(ctx, x, y, 0.24, 0.3, 0.7, h - 12, h - 4, '#3a2c24');
  pyramid(ctx, x, y - h, 0.28, 14, PAL.terracotta);
}

function drawHall(ctx: Ctx, x: number, y: number, t: number, stage: number) {
  if (stage === 0) {
    // fishermen's camp: striped tent + campfire
    groundShadow(ctx, x - 4, y - 2, 0.5);
    pyramid(ctx, x - 5, y - 2, 0.5, 26, '#f3ead8');
    for (let i = 0; i < 3; i++) {
      const u = 0.15 + i * 0.3;
      poly(ctx, [x - 5 - 16 + u * 16, y - 2 + u * 8, x - 5 - 16 + (u + 0.12) * 16, y - 2 + (u + 0.12) * 8, x - 5, y - 28], 'rgba(61,120,184,0.85)');
    }
    poly(ctx, [x - 5, y - 2 + 8, x - 1, y - 2 + 6, x - 5, y - 18], '#5a4434');
    logs(ctx, x + 12, y + 6);
    const f = 1 + Math.sin(t * 14) * 0.15;
    poly(ctx, [x + 10, y + 5, x + 18, y + 5, x + 14 + Math.sin(t * 9), y - 9 * f], '#ff8c2a');
    poly(ctx, [x + 12, y + 5, x + 16, y + 5, x + 14 + Math.sin(t * 11), y - 3 * f], '#ffe066');
    return;
  }
  if (stage === 1) {
    groundShadow(ctx, x, y, 0.7);
    box(ctx, x, y, 0.65, 18, PAL.plaster);
    // arcade on the front
    for (let i = 0; i < 3; i++) leftRect(ctx, x, y, 0.65, 0.12 + i * 0.28, 0.3 + i * 0.28, 0, 10, '#6d5a4a');
    rightRect(ctx, x, y, 0.65, 0.3, 0.55, 8, 13, '#3b4a5a');
    gable(ctx, x, y - 18, 0.65, 14, PAL.terracotta, PAL.plaster);
    flag(ctx, x + 4, y - 30, 16, PAL.boatBlue, t);
    return;
  }
  if (stage === 2) {
    groundShadow(ctx, x, y, 0.8);
    campanile(ctx, x - 7, y - 7, 42);
    box(ctx, x + 2, y + 2, 0.6, 20, PAL.plaster);
    for (let i = 0; i < 3; i++) leftRect(ctx, x + 2, y + 2, 0.6, 0.12 + i * 0.28, 0.3 + i * 0.28, 0, 10, '#6d5a4a');
    rightRect(ctx, x + 2, y + 2, 0.6, 0.3, 0.5, 9, 15, '#3b4a5a');
    rightRect(ctx, x + 2, y + 2, 0.6, 0.62, 0.82, 9, 15, '#3b4a5a');
    gable(ctx, x + 2, y - 18, 0.6, 13, PAL.terracotta, PAL.plaster);
    return;
  }
  // stage 3+: palazzo with dome and campanile
  groundShadow(ctx, x, y, 0.95);
  campanile(ctx, x - 16, y - 8, 52);
  box(ctx, x + 2, y + 2, 0.72, 24, PAL.plasterWarm);
  for (let i = 0; i < 4; i++) leftRect(ctx, x + 2, y + 2, 0.72, 0.08 + i * 0.23, 0.22 + i * 0.23, 0, 11, '#6d5a4a');
  for (let i = 0; i < 3; i++) rightRect(ctx, x + 2, y + 2, 0.72, 0.15 + i * 0.28, 0.3 + i * 0.28, 12, 18, '#3b4a5a');
  box(ctx, x + 2, y - 22, 0.42, 6, PAL.plaster);
  dome(ctx, x + 2, y - 30, 13, PAL.terracotta);
  flag(ctx, x + 2, y - 46, 12, PAL.boatBlue, t);
}
