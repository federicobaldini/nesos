// Land layer: the island's tiles and the roads on them, and the rival islands' land, cached as one image a little larger than the screen while nothing changes.
import { CENTER, SIZE } from '../game/island';
import type { Rival } from '../game/rivals';
import { HH, HW, diamond, diamondPath, poly, shade, type Ctx } from './art/primitives';
import { ScreenCache } from './screenCache';
import { isRivalCoast } from './water';
import { LAND_H, clamp, easeOutBack, inView, iso, type Scene } from './view';

const GRASS = ['#a5c46a', '#9bbb62'];
const SAND = ['#f5e4bb', '#efdbad'];
/** Seconds a newly risen tile takes to come up out of the sea. */
const RISE_TIME = 0.9;
/** Height below the sea at which rising land starts (and is not yet drawn). */
const SUNKEN = -4;

/** Room around a tile's centre for its sides and road, in world pixels. */
const TILE_REACH = HH + LAND_H;

/**
 * Land changes only when the map or the camera does, so it is drawn once into an offscreen
 * canvas and copied each frame: one draw call instead of thousands.
 */
export class Terrain {
  /** Tiles still rising after an expansion: the time each one starts. */
  private rising = new Map<number, number>();
  private cache: ScreenCache;
  /** Where tiles are drawn: the screen while land rises, else the cache. */
  private ctx: Ctx;

  constructor(private s: Scene) {
    this.ctx = s.ctx;
    this.cache = new ScreenCache(s);
  }

  /** New land rises from the sea in a ripple from the centre. */
  onStageUp(from: number) {
    const { game, now } = this.s;
    for (const t of game.tiles)
      if (game.isActive(t.x, t.y) && !game.activeFor(from, t.x, t.y))
        this.rising.set(t.y * SIZE + t.x, now + Math.hypot(t.x - CENTER, t.y - CENTER) * 0.05);
  }

  draw(t: number) {
    if (this.rising.size) {
      this.cache.invalidate();
      this.ctx = this.s.ctx;
      this.drawLand(t);
      return;
    }
    const { game, ghost } = this.s;
    const rivals = game.rivals.free.map((r) => `${r.index}:${r.stage}:${r.buildings().length}`).join();
    this.cache.draw(`${game.mapRevision}|${ghost}|${rivals}`, (c) => {
      this.ctx = c;
      this.drawLand(t);
    });
  }

  /** Land tiles back to front (by diagonal), updating each tile's lift as it rises. */
  private drawLand(t: number) {
    const { game } = this.s;
    for (const r of game.rivals.free) this.drawRival(r);
    for (let d = 0; d < SIZE * 2; d++)
      for (let x = 0; x < SIZE; x++) {
        const y = d - x;
        if (y < 0 || y >= SIZE || !game.isActive(x, y)) continue;
        const i = y * SIZE + x;
        const lift = this.liftAt(i, t);
        this.s.lift[i] = lift;
        if (lift > SUNKEN && inView(this.s, (x - y) * HW, (x + y) * HH, TILE_REACH, TILE_REACH, HW)) this.drawTile(x, y, lift);
      }
  }

  private liftAt(i: number, t: number) {
    const r = this.rising.get(i);
    if (r === undefined) return LAND_H;
    const k = clamp((t - r) / RISE_TIME, 0, 1);
    if (k >= 1) this.rising.delete(i);
    return k <= 0 ? SUNKEN : LAND_H * easeOutBack(k) - (1 - k) * 4;
  }

  private drawTile(x: number, y: number, lift: number) {
    const { ctx } = this;
    const { game } = this.s;
    const i = y * SIZE + x;
    const tile = game.tiles[i];
    const p = iso(x, y);
    const coast = game.isCoast(x, y);
    const top = coast ? SAND[(x + y) & 1] : GRASS[tile.rnd > 0.5 ? 1 : 0];
    const side = coast ? '#dcbf8a' : '#c9a172';
    if (!game.isGround(x, y + 1)) poly(ctx, [p.x - HW, p.y - lift, p.x, p.y + HH - lift, p.x, p.y + HH, p.x - HW, p.y], shade(side, 0.95));
    if (!game.isGround(x + 1, y)) poly(ctx, [p.x, p.y + HH - lift, p.x + HW, p.y - lift, p.x + HW, p.y, p.x, p.y + HH], shade(side, 0.75));
    diamond(ctx, p.x, p.y - lift, 1.005, top);
    if (!coast && tile.rnd > 0.85 && !tile.node) {
      // little flowers for texture
      ctx.fillStyle = tile.rnd > 0.93 ? '#fff6d8' : '#f6a6c1';
      ctx.fillRect(p.x - 6, p.y - lift - 2, 2, 2);
      ctx.fillRect(p.x + 5, p.y - lift + 3, 2, 2);
    }
    if (game.roads.has(i)) {
      const warn = (this.s.ghost === 'road' || this.s.ghost === 'demolish') && !game.isConnectedRoad(x, y);
      this.drawRoad(p.x, p.y - lift, tile.rnd, (dx, dy) => game.isRoad(x + dx, y + dy) || !!game.buildingAt(x + dx, y + dy), warn);
    }
    if (this.s.ghost) {
      // a faint grid while building
      ctx.strokeStyle = 'rgba(40,60,20,0.12)';
      ctx.lineWidth = 1;
      diamondPath(ctx, p.x, p.y - lift, 1);
      ctx.stroke();
    }
  }

  /** A rival island's land and streets, back to front. */
  private drawRival(r: Rival) {
    const tiles = r.landTiles().sort((a, b) => a.x + a.y - (b.x + b.y));
    const built = new Set(r.buildings().map((b) => `${b.x},${b.y}`));
    for (const tile of tiles) {
      const { x, y } = tile;
      const p = iso(x, y);
      if (!inView(this.s, p.x, p.y, TILE_REACH, TILE_REACH, HW)) continue;
      const coast = isRivalCoast(this.s.game, x, y);
      const side = coast ? '#dcbf8a' : '#c9a172';
      if (!this.s.game.isGround(x, y + 1)) poly(this.ctx, [p.x - HW, p.y - LAND_H, p.x, p.y + HH - LAND_H, p.x, p.y + HH, p.x - HW, p.y], shade(side, 0.95));
      if (!this.s.game.isGround(x + 1, y)) poly(this.ctx, [p.x, p.y + HH - LAND_H, p.x + HW, p.y - LAND_H, p.x + HW, p.y, p.x, p.y + HH], shade(side, 0.75));
      diamond(this.ctx, p.x, p.y - LAND_H, 1.005, coast ? SAND[(x + y) & 1] : GRASS[tile.rnd > 0.5 ? 1 : 0]);
      if (r.isRoad(x, y)) this.drawRoad(p.x, p.y - LAND_H, tile.rnd, (dx, dy) => r.isRoad(x + dx, y + dy) || built.has(`${x + dx},${y + dy}`), false);
    }
  }

  /** Cobblestone path with arms toward linked neighbours (roads, buildings); `warn` marks it cut off from the agora. */
  private drawRoad(cx: number, cy: number, rnd: number, linked: (dx: number, dy: number) => boolean, warn: boolean) {
    const { ctx } = this;
    const r = 0.2;
    const P = (u: number, v: number) => [cx + (u - v) * HW, cy + (u + v) * HH];
    const quad = (u0: number, u1: number, v0: number, v1: number, c: string) =>
      poly(ctx, [...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1)], c);
    const links = roadArms(linked, r);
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

}

/** Road arms as (u0, u1, v0, v1) rectangles in tile space, one per linked neighbour. */
function roadArms(linked: (dx: number, dy: number) => boolean, r: number) {
  const arms: [number, number, number, number][] = [];
  if (linked(1, 0)) arms.push([r, 0.5, -r, r]);
  if (linked(-1, 0)) arms.push([-0.5, -r, -r, r]);
  if (linked(0, 1)) arms.push([-r, r, r, 0.5]);
  if (linked(0, -1)) arms.push([-r, r, -0.5, -r]);
  return arms;
}
