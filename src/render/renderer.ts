// Draws the world: sea, island tiles, nodes, buildings, ghosts and particles.
import { BUILDINGS, RESOURCES, RESOURCE_IDS, type BuildingId, type ResourceId, type Tool } from '../game/defs';
import type { Building, Game } from '../game/game';
import { CENTER, SIZE, hash2 } from '../game/island';
import { iconImage, type IconId } from '../ui/icons';
import { daylight, type Light } from './daylight';
import { drawBuilding } from './art/buildings';
import { drawNode } from './art/nodes';
import { drawCarrier, drawPerson } from './art/people';
import { HH, HW, diamond, diamondPath, poly, shade } from './art/primitives';
import { ship } from './art/props';

export const LAND_H = 10;

export function iso(x: number, y: number) {
  return { x: (x - y) * HW, y: (x + y) * HH };
}

interface Particle {
  icon?: IconId;
  x: number;
  y: number;
  text: string;
  born: number;
}

const GRASS = ['#a5c46a', '#9bbb62'];
const SAND = ['#f5e4bb', '#efdbad'];
const SHALLOW = ['', '#2f9fcf', '#4cc0da', '#3aaad3'];

/** A citizen strolling along the road network. */
interface Walker {
  from: number;
  to: number;
  start: number;
  dur: number;
  variant: number;
}

/** Someone hauling goods between a building and a depot along the roads. */
interface Carrier {
  /** Tile indices: the first and last are buildings, the rest road. */
  path: number[];
  start: number;
  /** Seconds per tile. */
  pace: number;
  res: ResourceId;
  tier: number;
  variant: number;
}

/** Idle citizens only stroll this many road tiles away from a depot. */
const STROLL_RANGE = 5;
/** Carriers on the roads at once: a few more as the population grows. */
const carrierCap = (pop: number) => Math.min(18, 4 + Math.floor(pop / 5));
/** Longest route (in tiles) a carrier takes. */
const MAX_TRIP = 40;
const MAX_STROLLERS = 20;
/** Seconds between trips of a building working at full speed. */
const TRIP_EVERY = 30;
/** Ships and fishing boats: seconds of one round (moored, out to sea and back). */
const VOYAGE_PERIOD = { harbor: 70, fishery: 45 };
/** Seconds per tile for each transport tier. */
const TIER_PACE = [1.4, 1.25, 1.5, 0.9];

/**
 * Most goods still travel on foot: animals and carts take only a share of the trips
 * (a bit more on long hauls), split among the vehicles researched so far.
 */
function carrierTier(best: number, tiles: number) {
  if (best === 0) return 0;
  const share = Math.min(0.4, 0.12 + 0.06 * best + tiles * 0.005);
  if (Math.random() >= share) return 0;
  return Math.random() < 0.6 ? best : 1 + Math.floor(Math.random() * best);
}

/** Where lamps, windows and fires glow at night, above each building's ground point. */
const LAMPS: Partial<Record<BuildingId, { h: number; r: number; a: number; whenWorking?: boolean }>> = {
  hall: { h: -12, r: 30, a: 0.3 },
  house: { h: -9, r: 22, a: 0.4 },
  harbor: { h: -14, r: 18, a: 0.4 },
  school: { h: -10, r: 20, a: 0.32 },
  academy: { h: -12, r: 22, a: 0.32 },
  scriptorium: { h: -10, r: 18, a: 0.32, whenWorking: true },
  kiln: { h: -6, r: 20, a: 0.4, whenWorking: true },
  foundry: { h: -6, r: 24, a: 0.45, whenWorking: true },
  lighthouse: { h: -52, r: 70, a: 0.6, whenWorking: true },
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeOutBack = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  cam = { x: 0, y: 0, zoom: 1.5 };
  hover: { x: number; y: number } | null = null;
  ghost: Tool | null = null;
  selected: Building | null = null;
  /** Building types picked out on the map: the rest of the island fades back. */
  highlight = new Set<BuildingId>();
  now = 0;

  private particles: Particle[] = [];
  private walkers: Walker[] = [];
  private carriers: Carrier[] = [];
  private nextTrip = new Map<number, number>();
  private wobble = new Map<number, number>();
  private rising = new Map<number, number>();
  private placed = new Map<number, number>();
  private shallow = new Uint8Array(SIZE * SIZE);
  private lift = new Float32Array(SIZE * SIZE);
  private w = 0;
  private h = 0;
  private dpr = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    private game: Game,
  ) {
    this.ctx = canvas.getContext('2d')!;
    const c = iso(CENTER, CENTER);
    this.cam.x = c.x;
    this.cam.y = c.y;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.computeShallow();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  // ---------- effects ----------
  addParticle(tx: number, ty: number, text: string, icon?: IconId) {
    const p = iso(tx, ty);
    this.particles.push({ x: p.x + (Math.random() - 0.5) * 16, y: p.y - LAND_H - 30, text, icon, born: this.now });
  }
  wobbleTile(tx: number, ty: number) {
    this.wobble.set(ty * SIZE + tx, this.now);
  }
  popBuilding(b: Building) {
    this.placed.set(b.id, this.now);
  }
  onStageUp(from: number) {
    for (const t of this.game.tiles)
      if (this.game.isActive(t.x, t.y) && !this.game.activeFor(from, t.x, t.y))
        this.rising.set(t.y * SIZE + t.x, this.now + Math.hypot(t.x - CENTER, t.y - CENTER) * 0.05);
    this.computeShallow();
  }

  /** Water shade around the active island: 1-2 = shallows, 3 = submerged future land. */
  private computeShallow() {
    const g = this.game;
    for (const t of g.tiles) {
      const i = t.y * SIZE + t.x;
      if (g.isActive(t.x, t.y)) {
        this.shallow[i] = 0;
        continue;
      }
      if (t.land) {
        this.shallow[i] = 3;
        continue;
      }
      let best = 0;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (g.isActive(t.x + dx, t.y + dy)) best = Math.max(best, Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 2 : 1);
      this.shallow[i] = best;
    }
  }

  // ---------- coordinates ----------
  screenToWorld(sx: number, sy: number) {
    return {
      x: (sx - this.w / 2) / this.cam.zoom + this.cam.x,
      y: (sy - this.h / 2) / this.cam.zoom + this.cam.y,
    };
  }
  pickTile(sx: number, sy: number) {
    const p = this.screenToWorld(sx, sy);
    const wy = p.y + LAND_H;
    return {
      x: Math.round((p.x / HW + wy / HH) / 2),
      y: Math.round((wy / HH - p.x / HW) / 2),
    };
  }
  /** Like pickTile, but tall objects (trees, buildings) can be clicked on their sprite. */
  pick(sx: number, sy: number) {
    const base = this.pickTile(sx, sy);
    const p = this.screenToWorld(sx, sy);
    const g = this.game;
    let best: { x: number; y: number } | null = null;
    let bestDepth = -Infinity;
    for (let dy = 0; dy <= 2; dy++)
      for (let dx = 0; dx <= 2; dx++) {
        const tx = base.x + dx;
        const ty = base.y + dy;
        if (!g.isActive(tx, ty)) continue;
        if (!g.tileAt(tx, ty)!.node && !g.buildingAt(tx, ty)) continue;
        const c = iso(tx, ty);
        const gy = c.y - LAND_H;
        if (p.x > c.x - 16 && p.x < c.x + 16 && p.y > gy - 40 && p.y < gy + 8 && tx + ty > bestDepth) {
          bestDepth = tx + ty;
          best = { x: tx, y: ty };
        }
      }
    return best ?? base;
  }

  clampCamera() {
    const min = iso(0, SIZE);
    const max = iso(SIZE, 0);
    this.cam.x = clamp(this.cam.x, min.x, max.x);
    this.cam.y = clamp(this.cam.y, 0, iso(SIZE, SIZE).y);
  }

  // ---------- drawing ----------
  draw(t: number) {
    this.now = t;
    const { ctx, game } = this;
    const z = this.cam.zoom;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, this.h);
    bg.addColorStop(0, '#2f9bcc');
    bg.addColorStop(1, '#1f78ad');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.setTransform(
      this.dpr * z,
      0,
      0,
      this.dpr * z,
      this.dpr * (this.w / 2 - this.cam.x * z),
      this.dpr * (this.h / 2 - this.cam.y * z),
    );

    this.drawWater(t);
    this.drawLand(t);
    this.drawCursor();
    this.drawObjects(t);
    const light = daylight.sample();
    this.drawTimeOfDay(light, t);
    this.drawStatusIcons(t);
    this.drawParticles(t);
    this.drawLighting(light);
  }

  /** Tint the scene for the time of day, then light lamps, windows and fires after dusk. */
  private drawTimeOfDay(l: Light, t: number) {
    const { ctx, game } = this;
    const world = ctx.getTransform();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const [r, g, b] = l.tint.map(Math.round);
    if (r < 255 || g < 255 || b < 255) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    if (l.wash[3] > 0.003) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = `rgba(${l.wash.slice(0, 3).map(Math.round).join(',')},${l.wash[3] * 4})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(world);
    if (l.lamps < 0.02) return;

    ctx.globalCompositeOperation = 'lighter';
    for (const bd of game.buildings) {
      const src = LAMPS[bd.type];
      if (!src) continue;
      const working = bd.status === 'ok' && !bd.paused;
      if (src.whenWorking && !working) continue;
      const i = bd.y * SIZE + bd.x;
      const p = iso(bd.x, bd.y);
      const [ox, oy] = bd.type === 'hall' && game.stage === 0 ? [14, -2] : [0, src.h];
      const x = p.x + ox;
      const y = p.y - this.lift[i] + oy;
      const flicker = 1 + Math.sin(t * 7 + bd.id * 1.7) * 0.06 + Math.sin(t * 13 + bd.id) * 0.04;
      const rad = src.r * flicker;
      const a = src.a * l.lamps;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, rad);
      glow.addColorStop(0, `rgba(255,190,100,${a})`);
      glow.addColorStop(0.2, `rgba(255,160,70,${a * 0.4})`);
      glow.addColorStop(1, 'rgba(255,140,50,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Screen-space finishing pass: sunlight for the time of day and a soft vignette. */
  private drawLighting(l: Light) {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (l.sun > 0.01) {
      const sun = ctx.createRadialGradient(this.w * 0.2, -this.h * 0.1, 0, this.w * 0.2, -this.h * 0.1, this.w * 0.9);
      sun.addColorStop(0, `rgba(255,${Math.round(214 - (l.sun > 1 ? (l.sun - 1) * 80 : 0))},150,${0.16 * l.sun})`);
      sun.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    const v = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.45, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.75);
    v.addColorStop(0, 'rgba(10,30,50,0)');
    v.addColorStop(1, 'rgba(10,30,50,0.28)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  private drawWater(t: number) {
    const { ctx, game } = this;
    const night = daylight.sample().night;
    const m = 10;
    for (let y = -m; y < SIZE + m; y++)
      for (let x = -m; x < SIZE + m; x++) {
        const p = iso(x, y);
        const inb = game.inBounds(x, y);
        const s = inb ? this.shallow[y * SIZE + x] : 0;
        const wave = Math.sin(t * 1.1 + x * 0.8 + y * 0.45) * 0.5 + 0.5;
        if (s > 0) {
          diamond(ctx, p.x, p.y, 1.02, shade(SHALLOW[s], 0.96 + wave * 0.08));
        } else if (night > 0.05 && hash2(x, y, 7) < 0.05) {
          // starlight glinting on the dark sea
          const tw = Math.sin(t * (1.5 + hash2(x, y, 9) * 2) + hash2(x, y, 11) * 6) * 0.5 + 0.5;
          ctx.fillStyle = `rgba(255,250,225,${night * tw * 0.9})`;
          ctx.fillRect(p.x - 0.75 + (hash2(x, y, 13) - 0.5) * 20, p.y - 0.75 + (hash2(x, y, 15) - 0.5) * 8, 1.5, 1.5);
        } else if (wave > 0.75) {
          ctx.fillStyle = `rgba(255,255,255,${(wave - 0.75) * 0.22})`;
          diamondPath(ctx, p.x, p.y, 0.9);
          ctx.fill();
        }
      }
    // foam ring hugging the coast
    const foam = 0.25 + Math.sin(t * 2) * 0.08;
    ctx.fillStyle = `rgba(255,255,255,${foam})`;
    for (const tile of game.tiles) {
      if (!game.isCoast(tile.x, tile.y)) continue;
      const p = iso(tile.x, tile.y);
      diamondPath(ctx, p.x, p.y + 2, 1.18 + Math.sin(t * 2 + tile.rnd * 6) * 0.04);
      ctx.fill();
    }
  }

  private drawLand(t: number) {
    const { ctx, game } = this;
    for (let s = 0; s < SIZE * 2; s++)
      for (let x = 0; x < SIZE; x++) {
        const y = s - x;
        if (y < 0 || y >= SIZE || !game.isActive(x, y)) continue;
        const i = y * SIZE + x;
        const tile = game.tiles[i];
        let lift = LAND_H;
        const r = this.rising.get(i);
        if (r !== undefined) {
          const k = clamp((t - r) / 0.9, 0, 1);
          if (k >= 1) this.rising.delete(i);
          lift = k <= 0 ? -4 : LAND_H * easeOutBack(k) - (1 - k) * 4;
        }
        this.lift[i] = lift;
        if (lift <= -4) continue;
        const p = iso(x, y);
        const coast = game.isCoast(x, y);
        const top = coast ? SAND[(x + y) & 1] : GRASS[tile.rnd > 0.5 ? 1 : 0];
        const side = coast ? '#dcbf8a' : '#c9a172';
        if (!game.isActive(x, y + 1))
          poly(ctx, [p.x - HW, p.y - lift, p.x, p.y + HH - lift, p.x, p.y + HH, p.x - HW, p.y], shade(side, 0.95));
        if (!game.isActive(x + 1, y))
          poly(ctx, [p.x, p.y + HH - lift, p.x + HW, p.y - lift, p.x + HW, p.y, p.x, p.y + HH], shade(side, 0.75));
        diamond(ctx, p.x, p.y - lift, 1.005, top);
        if (!coast && tile.rnd > 0.85 && !tile.node) {
          // little flowers for texture
          ctx.fillStyle = tile.rnd > 0.93 ? '#fff6d8' : '#f6a6c1';
          ctx.fillRect(p.x - 6, p.y - lift - 2, 2, 2);
          ctx.fillRect(p.x + 5, p.y - lift + 3, 2, 2);
        }
        if (game.roads.has(i)) this.drawRoad(x, y, p.x, p.y - lift, tile.rnd);
        if (this.ghost) {
          ctx.strokeStyle = 'rgba(40,60,20,0.12)';
          ctx.lineWidth = 1;
          diamondPath(ctx, p.x, p.y - lift, 1);
          ctx.stroke();
        }
      }
  }

  /** Cobblestone path with arms toward linked neighbors (roads, buildings). */
  private drawRoad(x: number, y: number, cx: number, cy: number, rnd: number) {
    const { ctx, game } = this;
    const r = 0.2;
    const P = (u: number, v: number) => [cx + (u - v) * HW, cy + (u + v) * HH];
    const quad = (u0: number, u1: number, v0: number, v1: number, c: string) =>
      poly(ctx, [...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1)], c);
    const links: [number, number, number, number][] = [];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (!game.isRoad(x + dx, y + dy) && !game.buildingAt(x + dx, y + dy)) continue;
      if (dx === 1) links.push([r, 0.5, -r, r]);
      if (dx === -1) links.push([-0.5, -r, -r, r]);
      if (dy === 1) links.push([-r, r, r, 0.5]);
      if (dy === -1) links.push([-r, r, -0.5, -r]);
    }
    const warn = (this.ghost === 'road' || this.ghost === 'demolish') && !game.isConnectedRoad(x, y);
    const edge = warn ? '#c98b72' : '#c9b48c';
    const fill = warn ? '#efc9b3' : '#e8dabb';
    const e = 0.05;
    quad(-r - e, r + e, -r - e, r + e, edge);
    for (const [u0, u1, v0, v1] of links) quad(u0 - (u0 === -0.5 ? 0 : e), u1 + (u1 === 0.5 ? 0 : e), v0 - (v0 === -0.5 ? 0 : e), v1 + (v1 === 0.5 ? 0 : e), edge);
    quad(-r, r, -r, r, fill);
    for (const l of links) quad(...l, fill);
    // a few cobbles
    ctx.fillStyle = 'rgba(150,125,90,0.35)';
    for (let k = 0; k < 3; k++) {
      const [px, py] = P((((rnd * 7 + k * 0.37) % 1) - 0.5) * r * 1.6, (((rnd * 13 + k * 0.61) % 1) - 0.5) * r * 1.6);
      ctx.fillRect(px - 1.5, py - 0.75, 3, 1.5);
    }
  }

  private drawCursor() {
    const { ctx, game } = this;
    if (this.highlight.size) {
      const pulse = 0.55 + Math.sin(this.now * 4) * 0.25;
      for (const b of game.buildings) {
        if (!this.highlight.has(b.type)) continue;
        const p = iso(b.x, b.y);
        const gy = p.y - this.lift[b.y * SIZE + b.x];
        ctx.fillStyle = `rgba(255,211,77,${0.25 * pulse})`;
        diamondPath(ctx, p.x, gy, 1);
        ctx.fill();
        ctx.strokeStyle = `rgba(255,190,40,${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
    if (this.selected) {
      const p = iso(this.selected.x, this.selected.y);
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2.5;
      diamondPath(ctx, p.x, p.y - LAND_H, 0.95);
      ctx.stroke();
    }
    const h = this.hover;
    if (!h || !game.isActive(h.x, h.y)) return;
    const p = iso(h.x, h.y);
    if (this.ghost === 'demolish') {
      const target =
        game.isRoad(h.x, h.y) || !!game.tileAt(h.x, h.y)!.node || (game.buildingAt(h.x, h.y) && game.buildingAt(h.x, h.y)!.type !== 'hall');
      ctx.fillStyle = target ? 'rgba(255,80,60,0.45)' : 'rgba(255,255,255,0.15)';
      diamondPath(ctx, p.x, p.y - LAND_H, 1);
      ctx.fill();
    } else if (this.ghost === 'road') {
      const ok = !game.roadError(h.x, h.y);
      ctx.fillStyle = ok ? 'rgba(255,240,200,0.6)' : 'rgba(255,90,80,0.35)';
      diamondPath(ctx, p.x, p.y - LAND_H, ok ? 0.5 : 1);
      ctx.fill();
    } else if (this.ghost) {
      const ok = !game.placementError(this.ghost, h.x, h.y);
      ctx.fillStyle = ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,90,80,0.35)';
      diamondPath(ctx, p.x, p.y - LAND_H, 1);
      ctx.fill();
      const need = BUILDINGS[this.ghost].needsAdjacent;
      if (need) {
        ctx.strokeStyle = '#fff3a0';
        ctx.lineWidth = 2;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const tx = h.x + dx;
            const ty = h.y + dy;
            if ((dx || dy) && game.isActive(tx, ty) && game.tileAt(tx, ty)!.node === need) {
              const q = iso(tx, ty);
              diamondPath(ctx, q.x, q.y - LAND_H, 0.7);
              ctx.stroke();
            }
          }
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      diamondPath(ctx, p.x, p.y - LAND_H, 1);
      ctx.stroke();
    }
  }

  private drawObjects(t: number) {
    const { ctx, game } = this;
    type Item = { d: number; x: number; fn: () => void };
    const items: Item[] = [];

    for (const tile of game.tiles) {
      if (!tile.node || !game.isActive(tile.x, tile.y)) continue;
      const i = tile.y * SIZE + tile.x;
      if (this.lift[i] <= -4) continue;
      const p = iso(tile.x, tile.y);
      const gy = p.y - this.lift[i];
      const wt = this.wobble.get(i);
      let wob = 0;
      if (wt !== undefined) {
        const age = t - wt;
        if (age > 0.5) this.wobble.delete(i);
        else wob = Math.sin(age * 40) * 4 * (1 - age / 0.5);
      }
      const node = tile.node;
      const fade = this.highlight.size > 0;
      items.push({
        d: tile.x + tile.y,
        x: tile.x,
        fn: () => {
          if (fade) ctx.globalAlpha = 0.45;
          drawNode(ctx, node, p.x, gy, tile.rnd, wob, t);
          ctx.globalAlpha = 1;
        },
      });
    }

    for (const b of game.buildings) {
      const i = b.y * SIZE + b.x;
      const p = iso(b.x, b.y);
      const gy = p.y - this.lift[i];
      const wd = BUILDINGS[b.type].placement === 'coast' ? game.waterDir(b.x, b.y) : null;
      const pt = this.placed.get(b.id);
      items.push({
        d: b.x + b.y,
        x: b.x,
        fn: () => {
          let s = 1;
          if (pt !== undefined) {
            const k = clamp((t - pt) / 0.35, 0, 1);
            if (k >= 1) this.placed.delete(b.id);
            s = easeOutBack(k);
          }
          ctx.save();
          ctx.translate(p.x, gy);
          ctx.scale(1, s);
          if (this.highlight.size && !this.highlight.has(b.type)) ctx.globalAlpha = 0.3;
          drawBuilding(ctx, b.type, 0, 0, t, {
            stage: game.stage,
            variant: b.id,
            working: b.status === 'ok',
          });
          ctx.restore();
        },
      });
      // harbor ships and fishing boats: moored most of the time, now and then out to sea and back
      if (wd && (b.type === 'harbor' || b.type === 'fishery')) {
        const room = this.seaRoom(b, wd[0], wd[1]);
        const v = b.status === 'ok' ? this.voyage(b, t, room) : { dist: 0, back: false };
        const k = 0.95 + v.dist;
        const bx = b.x + wd[0] * k;
        const by = b.y + wd[1] * k;
        const sp = iso(bx, by);
        const out = iso(wd[0], wd[1]).x;
        const flip = v.dist > 0 && (v.back ? out > 0 : out < 0);
        items.push({
          d: bx + by,
          x: bx,
          fn: () => {
            ctx.save();
            ctx.translate(sp.x, gy - p.y + sp.y + 10);
            if (flip) ctx.scale(-1, 1);
            ship(ctx, 0, 0, t + b.id, b.type === 'harbor');
            ctx.restore();
          },
        });
      }
    }


    const h = this.hover;
    const g = this.ghost;
    if (g && g !== 'road' && g !== 'demolish' && h && game.isActive(h.x, h.y) && !game.tileAt(h.x, h.y)!.node && !game.buildingAt(h.x, h.y) && !game.isRoad(h.x, h.y)) {
      const type: BuildingId = g;
      const p = iso(h.x, h.y);
      const wd = BUILDINGS[type].placement === 'coast' ? game.waterDir(h.x, h.y) : null;
      items.push({
        d: h.x + h.y + 0.5,
        x: h.x,
        fn: () => {
          ctx.globalAlpha = 0.6;
          drawBuilding(ctx, type, p.x, p.y - LAND_H, t, {
            stage: game.stage,
            variant: 0,
            working: false,
            water: wd ? iso(wd[0], wd[1]) : undefined,
          });
          ctx.globalAlpha = 1;
        },
      });
    }

    // workers at their buildings
    for (const b of game.buildings) {
      const n = Math.min(4, b.assigned);
      if (!n || b.status !== 'ok' || BUILDINGS[b.type].depot) continue;
      const p = iso(b.x, b.y);
      const gy = p.y - this.lift[b.y * SIZE + b.x];
      for (let i = 0; i < n; i++) {
        const px = p.x - 12 + i * 9;
        const py = gy + 9 - i * 2;
        items.push({ d: b.x + b.y + 0.4, x: b.x, fn: () => drawPerson(ctx, px, py, t, b.id * 3 + i, 'work') });
      }
    }
    // strolling citizens
    this.updateWalkers(t);
    for (const w of this.walkers) {
      const k = clamp((t - w.start) / w.dur, 0, 1);
      const fx = w.from % SIZE;
      const fy = (w.from - fx) / SIZE;
      const tx = w.to % SIZE;
      const ty = (w.to - tx) / SIZE;
      const wx = fx + (tx - fx) * k;
      const wy = fy + (ty - fy) * k;
      const p = iso(wx, wy);
      // keep to one side of the road so people don't overlap head-on
      const side = (w.variant % 2 ? 1 : -1) * 4;
      items.push({ d: wx + wy + 0.2, x: wx, fn: () => drawPerson(ctx, p.x + side, p.y - LAND_H + 2, t, w.variant, 'walk') });
    }

    // carriers hauling goods
    this.updateCarriers(t);
    for (const c of this.carriers) {
      const k = (t - c.start) / c.pace;
      const seg = Math.min(c.path.length - 2, Math.floor(k));
      const f = clamp(k - seg, 0, 1);
      const a = c.path[seg];
      const b = c.path[seg + 1];
      const ax = a % SIZE;
      const ay = (a - ax) / SIZE;
      const bx = b % SIZE;
      const by = (b - bx) / SIZE;
      // the first and last half tiles are inside the buildings: start and stop at their door
      const lo = seg === 0 ? 0.45 : 0;
      const hi = seg === c.path.length - 2 ? 0.55 : 1;
      const kk = lo + (hi - lo) * f;
      const wx = ax + (bx - ax) * kk;
      const wy = ay + (by - ay) * kk;
      const p = iso(wx, wy);
      const dirX = bx - ax - (by - ay);
      const side = (c.variant % 2 ? 1 : -1) * 3;
      const img = iconImage(c.res);
      items.push({
        d: wx + wy + 0.25,
        x: wx,
        fn: () => drawCarrier(ctx, p.x + side, p.y - LAND_H + 2, t, c.tier, c.variant, dirX < 0, img.complete ? img : null),
      });
    }

    items.sort((a, b) => a.d - b.d || a.x - b.x);
    for (const it of items) it.fn();
  }

  /** Send carriers from working buildings to their depot (and back with inputs), paced by output. */
  private updateCarriers(t: number) {
    const game = this.game;
    this.carriers = this.carriers.filter((c) => t < c.start + c.pace * (c.path.length - 1));
    const tier = game.transportTier;
    const cap = carrierCap(game.pop);
    const working = game.buildings.filter((b) => b.status === 'ok' || b.status === 'noInput');
    for (const b of game.buildings) {
      const def = BUILDINGS[b.type];
      if (def.depot || b.status !== 'ok' || b.eff <= 0 || !(def.produces || def.sells)) {
        this.nextTrip.delete(b.id);
        continue;
      }
      const due = this.nextTrip.get(b.id);
      const every = (TRIP_EVERY / Math.max(0.5, Math.min(2, b.eff))) * (0.75 + Math.random() * 0.5);
      if (due === undefined) {
        this.nextTrip.set(b.id, t + Math.random() * every);
        continue;
      }
      if (t < due) continue;
      this.nextTrip.set(b.id, t + every);
      if (this.carriers.length >= cap) continue;

      let path: number[] | null = null;
      let res: ResourceId | undefined;
      const here = b.y * SIZE + b.x;
      if (def.sells) {
        // the harbor fetches goods for sale from a depot
        res = RESOURCE_IDS.filter((r) => game.sell[r] && game.res[r] >= 1).sort((a, c) => game.price(c) - game.price(a))[0];
        const road = game.haulPath(b);
        if (res && road.length) path = [here, ...road].reverse();
      } else {
        const r = Object.keys(def.produces!)[0] as ResourceId;
        if (RESOURCES[r].intangible) continue;
        res = r;
        // deliver straight to whoever uses it (homes eat, workshops process, harbors sell), else to a depot
        const users = working.filter((o) => {
          const od = BUILDINGS[o.type];
          return o !== b && ((r === 'food' && !!od.popCap) || !!od.consumes?.[r] || (!!od.sells && game.sell[r]));
        });
        if (users.length && Math.random() < 0.6) path = game.roadPath(b, users[Math.floor(Math.random() * users.length)]);
        if (!path) {
          const road = game.haulPath(b);
          if (road.length) path = [here, ...road];
        }
      }
      if (!res || !path || path.length < 2 || path.length > MAX_TRIP) continue;
      const how = carrierTier(tier, path.length);
      this.carriers.push({ path, start: t, pace: TIER_PACE[how] * (0.9 + Math.random() * 0.2), res, tier: how, variant: Math.floor(Math.random() * 1000) });
    }
  }

  /** How far (in tiles) a coastal building's boat is from its mooring, and whether it is heading back. */
  private voyage(b: Building, t: number, room: number): { dist: number; back: boolean } {
    const period = b.type === 'harbor' ? VOYAGE_PERIOD.harbor : VOYAGE_PERIOD.fishery;
    const ph = (((t + b.id * 17.3) % period) + period) % period / period;
    const ease = (k: number) => k * k * (3 - 2 * k);
    if (ph < 0.5 || room < 1) return { dist: 0, back: false };
    if (ph < 0.72) return { dist: room * ease((ph - 0.5) / 0.22), back: false };
    if (ph < 0.78) return { dist: room, back: false };
    return { dist: room * (1 - ease((ph - 0.78) / 0.22)), back: true };
  }

  /** Open water in front of a coastal building, in tiles (boats sail at most this far). */
  private seaRoom(b: Building, dx: number, dy: number) {
    let k = 1;
    while (k < 7 && !this.game.isActive(b.x + dx * (k + 1), b.y + dy * (k + 1))) k++;
    return k - 0.95;
  }

  /** Idle citizens stroll on the roads around the Agora and the storehouses. */
  private updateWalkers(t: number) {
    const game = this.game;
    const near = (i: number) => (game.depotDistAt(i) ?? Infinity) <= STROLL_RANGE;
    const roads = [...game.roads].filter(near);
    if (!roads.length) {
      this.walkers = [];
      return;
    }
    const want = Math.min(MAX_STROLLERS, game.workersFree, roads.length * 2);
    while (this.walkers.length > want) this.walkers.pop();
    while (this.walkers.length < want) {
      const i = roads[Math.floor(Math.random() * roads.length)];
      this.walkers.push({ from: i, to: i, start: t, dur: 0, variant: Math.floor(Math.random() * 1000) });
    }
    for (const w of this.walkers) {
      if (t < w.start + w.dur) continue;
      if (!near(w.to)) {
        // road removed under their feet: reappear somewhere else
        w.to = roads[Math.floor(Math.random() * roads.length)];
      }
      const x = w.to % SIZE;
      const y = (w.to - x) / SIZE;
      const next: number[] = [];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (game.isConnectedRoad(x + dx, y + dy) && near((y + dy) * SIZE + x + dx)) next.push((y + dy) * SIZE + x + dx);
      const forward = next.filter((n) => n !== w.from);
      const choice = forward.length ? forward : next;
      w.from = w.to;
      w.to = choice.length ? choice[Math.floor(Math.random() * choice.length)] : w.to;
      w.start = t + (choice.length ? 0 : 1 + Math.random() * 2);
      w.dur = 1.6 + Math.random() * 0.6;
    }
  }

  private drawStatusIcons(t: number) {
    const { ctx, game } = this;
    for (const b of game.buildings) {
      if (b.status === 'ok') continue;
      const p = iso(b.x, b.y);
      const y = p.y - LAND_H - 46 + Math.sin(t * 3 + b.id) * 2;
      ctx.beginPath();
      ctx.arc(p.x, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#fff8ec';
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,44,37,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      const img = iconImage(b.status === 'noRoad' ? 'noroad' : b.status === 'noWorkers' ? 'sleep' : b.status === 'paused' ? 'pause' : 'warning');
      if (img.complete) ctx.drawImage(img, p.x - 6, y - 6, 12, 12);
    }
  }

  private drawParticles(t: number) {
    const { ctx } = this;
    this.particles = this.particles.filter((p) => t - p.born < 1);
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ui-rounded, system-ui, sans-serif';
    for (const p of this.particles) {
      const k = (t - p.born) / 1;
      ctx.globalAlpha = 1 - k * k;
      const y = p.y - k * 28;
      const tw = p.text ? ctx.measureText(p.text).width : 0;
      const x = p.icon ? p.x - 7 : p.x;
      if (p.text) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(40,30,20,0.6)';
        ctx.strokeText(p.text, x, y);
        ctx.fillStyle = '#fffbe8';
        ctx.fillText(p.text, x, y);
      }
      if (p.icon) {
        const img = iconImage(p.icon);
        if (img.complete) ctx.drawImage(img, x + tw / 2 + 1, y - 12, 15, 15);
      }
    }
    ctx.globalAlpha = 1;
  }
}
