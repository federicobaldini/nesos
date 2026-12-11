// Procedural isometric art: every sprite is drawn with canvas primitives, no image assets.
import type { BuildingId, NodeType } from '../game/defs';

export const HW = 32; // half tile width
export const HH = 16; // half tile height

type Ctx = CanvasRenderingContext2D;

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
  poly(ctx, [x - hw, y, x, y + hh, x, y + hh - h, x - hw, y - h], shade(color, 0.88));
  poly(ctx, [x, y + hh, x + hw, y, x + hw, y - h, x, y + hh - h], shade(color, 0.7));
  poly(ctx, [x, y - hh - h, x + hw, y - h, x, y + hh - h, x - hw, y - h], shade(color, 1.08));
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
  poly(ctx, [x + hw, y, x, y + hh, r2x, r2y], shade(wall, 0.7));
  poly(ctx, [x - hw, y, x, y + hh, r2x, r2y, r1x, r1y], shade(roof, 1));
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

function circle(ctx: Ctx, x: number, y: number, r: number, c: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = c;
  ctx.fill();
}

function groundShadow(ctx: Ctx, x: number, y: number, k: number) {
  ctx.fillStyle = 'rgba(30,50,20,0.18)';
  diamondPath(ctx, x + 2, y + 2, k);
  ctx.fill();
}

function smoke(ctx: Ctx, x: number, y: number, t: number) {
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.45 + i / 4) % 1;
    ctx.globalAlpha = (1 - p) * 0.55;
    circle(ctx, x + Math.sin(p * 5 + i) * 3 + p * 8, y - p * 34, 3 + p * 6, '#e9e4dc');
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
    circle(ctx, x + dx, y + dy, 1.6, '#d7aa72');
  }
}

// ---------------- resource nodes ----------------

export function drawNode(ctx: Ctx, type: NodeType, x: number, y: number, rnd: number, wob: number, t: number) {
  x += (rnd - 0.5) * 8;
  ctx.fillStyle = 'rgba(30,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === 'tree') {
    const s = 0.85 + rnd * 0.35;
    const sway = Math.sin(t * 1.3 + rnd * 10) * 0.8 + wob;
    ctx.fillStyle = '#7a5134';
    ctx.fillRect(x - 2, y - 12 * s, 4, 12 * s);
    if (rnd < 0.4) {
      // pine
      const c1 = '#2e7a52';
      const c2 = '#3f9563';
      for (let i = 0; i < 3; i++) {
        const by = y - (10 + i * 8) * s;
        const w = (12 - i * 3) * s;
        poly(ctx, [x - w + sway * (i + 1) * 0.4, by, x + w + sway * (i + 1) * 0.4, by, x + sway * (i + 1.5) * 0.5, by - 13 * s], i % 2 ? c2 : c1);
      }
    } else {
      circle(ctx, x + sway, y - 20 * s, 11 * s, '#3c8a3e');
      circle(ctx, x + sway - 4 * s, y - 24 * s, 7 * s, '#55a94e');
      circle(ctx, x + sway + 5 * s, y - 18 * s, 5 * s, '#317a35');
    }
  } else if (type === 'rock') {
    const j = wob * 0.5;
    poly(ctx, [x - 12 + j, y, x - 9 + j, y - 9, x - 2, y - 13, x + 8, y - 10, x + 12, y - 2, x + 6, y + 3, x - 6, y + 3], '#8d97a2');
    poly(ctx, [x - 9 + j, y - 9, x - 2, y - 13, x + 8, y - 10, x + 2, y - 5, x - 6, y - 5], '#bcc4cc');
    if (rnd > 0.5) {
      poly(ctx, [x + 9, y + 4, x + 11, y - 1, x + 16, y - 1, x + 17, y + 4], '#7f8994');
    }
  } else {
    const j = wob * 0.6;
    circle(ctx, x - 5 + j, y - 5, 7, '#3b8a3c');
    circle(ctx, x + 5 + j, y - 5, 7, '#348036');
    circle(ctx, x + j, y - 10, 8, '#4fa04a');
    for (const [dx, dy] of [
      [-5, -8],
      [3, -12],
      [6, -5],
      [-1, -3],
    ])
      circle(ctx, x + dx + j, y + dy, 1.8, '#e2405c');
  }
}

// ---------------- buildings ----------------

export interface BuildingArtOpts {
  stage: number;
  working: boolean;
  /** Screen-space offset toward water (docks). */
  water?: { x: number; y: number };
}

export function drawBuilding(ctx: Ctx, type: BuildingId, x: number, y: number, t: number, o: BuildingArtOpts) {
  switch (type) {
    case 'hall':
      return drawHall(ctx, x, y, t, o.stage);
    case 'house': {
      groundShadow(ctx, x, y, 0.6);
      box(ctx, x, y, 0.55, 14, '#efe0c0');
      leftRect(ctx, x, y, 0.55, 0.55, 0.8, 0, 8, '#7a4f33');
      rightRect(ctx, x, y, 0.55, 0.35, 0.65, 5, 10, '#8fd0e8');
      gable(ctx, x, y - 14, 0.55, 12, '#d4573f', '#efe0c0');
      return;
    }
    case 'woodcutter': {
      groundShadow(ctx, x, y, 0.6);
      box(ctx, x - 2, y - 1, 0.45, 12, '#a56d43');
      leftRect(ctx, x - 2, y - 1, 0.45, 0.5, 0.8, 0, 7, '#5a3a24');
      gable(ctx, x - 2, y - 13, 0.45, 11, '#4f8a3c', '#a56d43');
      logs(ctx, x + 13, y + 3);
      return;
    }
    case 'quarry': {
      diamond(ctx, x, y, 0.85, '#9c8f7e');
      diamond(ctx, x, y + 1, 0.6, '#7d7266');
      box(ctx, x - 8, y + 2, 0.16, 6, '#c3c9cf');
      box(ctx, x + 7, y + 3, 0.16, 6, '#b5bcc3');
      box(ctx, x + 1, y - 3, 0.16, 9, '#c9cfd5');
      // little crane
      ctx.strokeStyle = '#6b4a30';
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
    case 'farm': {
      diamond(ctx, x, y + 1, 0.92, '#8a5a34');
      diamond(ctx, x, y, 0.88, '#a26b3e');
      // crops on a 4x4 grid in tile space
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const a = (i + 0.5) / 4 - 0.5;
          const b = (j + 0.5) / 4 - 0.5;
          const px = x + (a - b) * HW * 0.88 * 1.0;
          const py = y + (a + b) * HH * 0.88 * 1.0;
          const sway = o.working ? Math.sin(t * 2 + i + j) * 1 : 0;
          ctx.strokeStyle = '#5f9a3a';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + sway, py - 7);
          ctx.stroke();
          circle(ctx, px + sway, py - 8, 2.4, '#e8c24f');
        }
      return;
    }
    case 'dock': {
      if (o.water) {
        // boat bobbing on the water side
        const bx = x + o.water.x * 0.95;
        const by = y + o.water.y * 0.95 + 10 + Math.sin(t * 2) * 1.5;
        poly(ctx, [bx - 12, by - 4, bx + 12, by - 4, bx + 8, by + 3, bx - 8, by + 3], '#7a4f33');
        ctx.strokeStyle = '#5a3a24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, by - 4);
        ctx.lineTo(bx, by - 24);
        ctx.stroke();
        poly(ctx, [bx + 1, by - 23, bx + 1, by - 7, bx + 11, by - 8], '#f6f1e4');
      }
      box(ctx, x, y + 2, 0.85, 3, '#b07a48');
      ctx.strokeStyle = 'rgba(80,50,30,0.35)';
      ctx.lineWidth = 1;
      // plank seams on the top face, running along one iso axis
      const k = 0.85;
      for (let i = 1; i < 6; i++) {
        const b = i / 6 - 0.5;
        const sx = x + (-0.5 - b) * HW * k;
        const sy = y - 1 + (-0.5 + b) * HH * k;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + HW * k, sy + HH * k);
        ctx.stroke();
      }
      box(ctx, x - 9, y - 2, 0.18, 7, '#c98f55');
      box(ctx, x - 3, y + 1, 0.15, 6, '#b97e46');
      return;
    }
    case 'sawmill': {
      groundShadow(ctx, x, y, 0.7);
      box(ctx, x, y, 0.6, 16, '#b5834f');
      leftRect(ctx, x, y, 0.6, 0.15, 0.45, 0, 9, '#5a3a24');
      gable(ctx, x, y - 16, 0.6, 12, '#7a5236', '#b5834f');
      // spinning blade on the right face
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
      ctx.fill();
      ctx.restore();
      logs(ctx, x - 18, y + 4);
      return;
    }
    case 'brickworks': {
      groundShadow(ctx, x, y, 0.7);
      box(ctx, x, y, 0.6, 14, '#c46a4a');
      leftRect(ctx, x, y, 0.6, 0.35, 0.65, 0, 7, o.working ? '#ffb347' : '#4a302a');
      pyramid(ctx, x, y - 14, 0.62, 10, '#5b4a44');
      box(ctx, x + 9, y - 4, 0.13, 34, '#6e5a52');
      if (o.working) smoke(ctx, x + 9, y - 42, t);
      return;
    }
    case 'lighthouse': {
      groundShadow(ctx, x, y, 0.55);
      box(ctx, x, y, 0.5, 6, '#a9a39a');
      const stripes = ['#f4f1ea', '#d9483b', '#f4f1ea', '#d9483b'];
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

function drawHall(ctx: Ctx, x: number, y: number, t: number, stage: number) {
  if (stage === 0) {
    // camp: tent + campfire
    groundShadow(ctx, x - 4, y - 2, 0.5);
    pyramid(ctx, x - 5, y - 2, 0.5, 26, '#e3a257');
    poly(ctx, [x - 5, y - 2 + 8, x - 1, y - 2 + 6, x - 5, y - 18], '#6b4226');
    logs(ctx, x + 12, y + 6);
    const f = 1 + Math.sin(t * 14) * 0.15;
    poly(ctx, [x + 10, y + 5, x + 18, y + 5, x + 14 + Math.sin(t * 9), y - 9 * f], '#ff8c2a');
    poly(ctx, [x + 12, y + 5, x + 16, y + 5, x + 14 + Math.sin(t * 11), y - 3 * f], '#ffe066');
    return;
  }
  if (stage === 1) {
    groundShadow(ctx, x, y, 0.7);
    box(ctx, x, y, 0.65, 18, '#c9935e');
    leftRect(ctx, x, y, 0.65, 0.4, 0.62, 0, 10, '#5a3a24');
    rightRect(ctx, x, y, 0.65, 0.3, 0.55, 8, 13, '#8fd0e8');
    gable(ctx, x, y - 18, 0.65, 16, '#8a4b2f', '#c9935e');
    flag(ctx, x + 4, y - 30, 16, '#3f7fd1', t);
    return;
  }
  if (stage === 2) {
    groundShadow(ctx, x, y, 0.8);
    box(ctx, x - 6, y - 6, 0.28, 40, '#d8d2c4');
    pyramid(ctx, x - 6, y - 46, 0.3, 14, '#3f6fb5');
    box(ctx, x + 2, y + 2, 0.6, 22, '#e6dfd0');
    leftRect(ctx, x + 2, y + 2, 0.6, 0.4, 0.62, 0, 11, '#5a3a24');
    rightRect(ctx, x + 2, y + 2, 0.6, 0.3, 0.5, 10, 16, '#8fd0e8');
    rightRect(ctx, x + 2, y + 2, 0.6, 0.62, 0.82, 10, 16, '#8fd0e8');
    gable(ctx, x + 2, y - 20, 0.6, 14, '#4b6fb5', '#e6dfd0');
    flag(ctx, x - 6, y - 60, 14, '#f0c341', t);
    return;
  }
  // stage 3+: castle
  groundShadow(ctx, x, y, 0.95);
  const tower = (tx: number, ty: number, h: number) => {
    box(ctx, tx, ty, 0.24, h, '#d9d3c6');
    pyramid(ctx, tx, ty - h, 0.28, 16, '#c0453a');
  };
  tower(x, y - 14, 44);
  tower(x - 18, y - 4, 38);
  box(ctx, x, y, 0.62, 26, '#e7e1d4');
  // crenellations
  for (let i = 0; i < 4; i++) leftRect(ctx, x, y, 0.62, i * 0.25 + 0.05, i * 0.25 + 0.17, 26, 30, '#cfc8ba');
  for (let i = 0; i < 4; i++) rightRect(ctx, x, y, 0.62, i * 0.25 + 0.05, i * 0.25 + 0.17, 26, 30, '#b3ad9f');
  leftRect(ctx, x, y, 0.62, 0.38, 0.64, 0, 14, '#5a3a24');
  tower(x + 18, y - 4, 38);
  tower(x, y + 8, 34);
  flag(ctx, x, y - 74, 14, '#f0c341', t);
}
