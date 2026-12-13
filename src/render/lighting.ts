// Lighting passes: the time-of-day tint, lamps and fires after dusk, sunlight and the vignette.
import { STAGES, type BuildingId } from '../game/defs';
import { SIZE } from '../game/island';
import type { Light } from './daylight';
import { inView, iso, type Scene } from './view';

/** Where lamps, windows and fires glow at night: height above the ground point, radius and strength. */
const LAMPS: Partial<Record<BuildingId, { h: number; r: number; a: number; whenWorking?: boolean }>> = {
  hall: { h: -12, r: 30, a: 0.3 },
  house: { h: -9, r: 22, a: 0.4 },
  harbor: { h: -14, r: 18, a: 0.4 },
  school: { h: -10, r: 20, a: 0.32 },
  academy: { h: -12, r: 22, a: 0.32 },
  greatTemple: { h: -14, r: 95, a: 0.4, whenWorking: true },
  theater: { h: -8, r: 34, a: 0.35, whenWorking: true },
  baths: { h: -8, r: 22, a: 0.35, whenWorking: true },
  scriptorium: { h: -10, r: 18, a: 0.32, whenWorking: true },
  kiln: { h: -6, r: 20, a: 0.4, whenWorking: true },
  mill: { h: -4, r: 18, a: 0.35, whenWorking: true },
  foundry: { h: -6, r: 24, a: 0.45, whenWorking: true },
  lighthouse: { h: -52, r: 70, a: 0.6, whenWorking: true },
};
/** Lamps burn at least this bright through a feast, even by day. */
const FEAST_LAMPS = 0.7;
/** The camp's fire sits beside the tent, not on top of it. */
const CAMPFIRE_OFFSET: [number, number] = [14, -2];

/** Tint the world for the time of day, then light lamps and fires. Runs in world space. */
export function drawTimeOfDay(s: Scene, l: Light, t: number) {
  const world = s.ctx.getTransform();
  tintScreen(s, l);
  s.ctx.setTransform(world);
  const lamps = s.game.feasts.on ? Math.max(l.lamps, FEAST_LAMPS) : l.lamps;
  if (lamps >= 0.02) drawLamps(s, lamps, t);
}

function tintScreen(s: Scene, l: Light) {
  const { ctx } = s;
  ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
  const [r, g, b] = l.tint.map(Math.round);
  if (r < 255 || g < 255 || b < 255) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, s.w, s.h);
  }
  if (l.wash[3] > 0.003) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(${l.wash.slice(0, 3).map(Math.round).join(',')},${l.wash[3] * 4})`;
    ctx.fillRect(0, 0, s.w, s.h);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawLamps(s: Scene, lamps: number, t: number) {
  const { ctx, game } = s;
  ctx.globalCompositeOperation = 'lighter';
  for (const b of game.buildings) {
    const src = LAMPS[b.type];
    if (!src || (src.whenWorking && (b.status !== 'ok' || b.paused))) continue;
    const p = iso(b.x, b.y);
    const [ox, oy] = b.type === 'hall' && STAGES[game.stage].agora === 'camp' ? CAMPFIRE_OFFSET : [0, src.h];
    const x = p.x + ox;
    const y = p.y - s.lift[b.y * SIZE + b.x] + oy;
    if (!inView(s, x, y, src.r, src.r)) continue;
    const flicker = 1 + Math.sin(t * 7 + b.id * 1.7) * 0.06 + Math.sin(t * 13 + b.id) * 0.04;
    glow(ctx, x, y, src.r * flicker, src.a * lamps);
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Resolution of the shared glow image: enough for the biggest lamp at full zoom. */
const GLOW_SIZE = 256;
let glowImage: HTMLCanvasElement | null = null;

/** One warm glow painted once and stamped for every lamp, instead of a new gradient per lamp each frame. */
function glowSprite() {
  if (glowImage) return glowImage;
  glowImage = document.createElement('canvas');
  glowImage.width = glowImage.height = GLOW_SIZE;
  const c = glowImage.getContext('2d')!;
  const r = GLOW_SIZE / 2;
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,190,100,1)');
  g.addColorStop(0.2, 'rgba(255,160,70,0.4)');
  g.addColorStop(1, 'rgba(255,140,50,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
  return glowImage;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rad: number, a: number) {
  ctx.globalAlpha = a;
  ctx.drawImage(glowSprite(), x - rad, y - rad, rad * 2, rad * 2);
  ctx.globalAlpha = 1;
}

/** Sun and vignette are smooth gradients: painted this much smaller than the screen and stretched over it. */
const FINISH_SCALE = 1 / 8;
let finish: { canvas: HTMLCanvasElement; key: string } | null = null;

/**
 * Screen-space finishing pass: sunlight for the time of day and a soft vignette, both baked into
 * one small cached layer so each frame costs a single stretched image instead of two gradients.
 */
export function drawSunAndVignette(s: Scene, l: Light) {
  const { ctx, w, h } = s;
  ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
  ctx.drawImage(finishLayer(w, h, Math.round(l.sun * 100) / 100), 0, 0, w, h);
}

function finishLayer(w: number, h: number, sun: number) {
  const key = `${w}|${h}|${sun}`;
  if (finish?.key === key) return finish.canvas;
  const canvas = finish?.canvas ?? document.createElement('canvas');
  canvas.width = Math.ceil(w * FINISH_SCALE);
  canvas.height = Math.ceil(h * FINISH_SCALE);
  const c = canvas.getContext('2d')!;
  c.setTransform(FINISH_SCALE, 0, 0, FINISH_SCALE, 0, 0);
  if (sun > 0.01) paintSun(c, w, h, sun);
  paintVignette(c, w, h);
  finish = { canvas, key };
  return canvas;
}

function paintSun(c: CanvasRenderingContext2D, w: number, h: number, sun: number) {
  // past 1 the sun is low and redder
  const green = Math.round(214 - (sun > 1 ? (sun - 1) * 80 : 0));
  const g = c.createRadialGradient(w * 0.2, -h * 0.1, 0, w * 0.2, -h * 0.1, w * 0.9);
  g.addColorStop(0, `rgba(255,${green},150,${0.16 * sun})`);
  g.addColorStop(1, 'rgba(255,214,150,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

function paintVignette(c: CanvasRenderingContext2D, w: number, h: number) {
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(10,30,50,0)');
  g.addColorStop(1, 'rgba(10,30,50,0.28)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
