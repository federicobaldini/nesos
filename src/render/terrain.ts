// Terrain layer: the sea with its shallows and foam, the island's tiles, and the roads on them.
import { CENTER, SIZE, hash2 } from '../game/island';
import { HH, HW, diamond, diamondPath, poly, shade } from './art/primitives';
import { LAND_H, clamp, easeOutBack, iso, type Scene } from './view';

const GRASS = ['#a5c46a', '#9bbb62'];
const SAND = ['#f5e4bb', '#efdbad'];
/** Water shades by depth: 1-2 = shallows, 3 = submerged future land. */
const SHALLOW = ['', '#2f9fcf', '#4cc0da', '#3aaad3'];
/** Sea tiles drawn beyond the map edge so the water reaches the screen border. */
const SEA_MARGIN = 10;
/** Seconds a newly risen tile takes to come up out of the sea. */
const RISE_TIME = 0.9;
/** Height below the sea at which rising land starts (and is not yet drawn). */
const SUNKEN = -4;

export class Terrain {
  private shallow = new Uint8Array(SIZE * SIZE);
  /** Tiles still rising after an expansion: the time each one starts. */
  private rising = new Map<number, number>();

  constructor(private s: Scene) {
    this.computeShallow();
  }

  /** New land rises from the sea in a ripple from the centre. */
  onStageUp(from: number) {
    const { game, now } = this.s;
    for (const t of game.tiles)
      if (game.isActive(t.x, t.y) && !game.activeFor(from, t.x, t.y))
        this.rising.set(t.y * SIZE + t.x, now + Math.hypot(t.x - CENTER, t.y - CENTER) * 0.05);
    this.computeShallow();
  }

  private computeShallow() {
    const g = this.s.game;
    for (const t of g.tiles) {
      const i = t.y * SIZE + t.x;
      if (g.isActive(t.x, t.y)) this.shallow[i] = 0;
      else if (t.land) this.shallow[i] = 3;
      else this.shallow[i] = this.shoreDepth(t.x, t.y);
    }
  }

  /** 2 right next to the island, 1 two tiles out, 0 in open water. */
  private shoreDepth(x: number, y: number) {
    let best = 0;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        if (this.s.game.isActive(x + dx, y + dy)) best = Math.max(best, Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 2 : 1);
    return best;
  }

  drawWater(t: number, night: number) {
    const { ctx, game } = this.s;
    for (let y = -SEA_MARGIN; y < SIZE + SEA_MARGIN; y++)
      for (let x = -SEA_MARGIN; x < SIZE + SEA_MARGIN; x++) {
        const p = iso(x, y);
        const s = game.inBounds(x, y) ? this.shallow[y * SIZE + x] : 0;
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
    this.drawFoam(t);
  }

  /** Foam ring hugging the coast. */
  private drawFoam(t: number) {
    const { ctx, game } = this.s;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.sin(t * 2) * 0.08})`;
    for (const tile of game.tiles) {
      if (!game.isCoast(tile.x, tile.y)) continue;
      const p = iso(tile.x, tile.y);
      diamondPath(ctx, p.x, p.y + 2, 1.18 + Math.sin(t * 2 + tile.rnd * 6) * 0.04);
      ctx.fill();
    }
  }

  /** Land tiles back to front (by diagonal), updating each tile's lift as it rises. */
  drawLand(t: number) {
    const { game } = this.s;
    for (let d = 0; d < SIZE * 2; d++)
      for (let x = 0; x < SIZE; x++) {
        const y = d - x;
        if (y < 0 || y >= SIZE || !game.isActive(x, y)) continue;
        const i = y * SIZE + x;
        const lift = this.liftAt(i, t);
        this.s.lift[i] = lift;
        if (lift > SUNKEN) this.drawTile(x, y, lift);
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
    const { ctx, game } = this.s;
    const i = y * SIZE + x;
    const tile = game.tiles[i];
    const p = iso(x, y);
    const coast = game.isCoast(x, y);
    const top = coast ? SAND[(x + y) & 1] : GRASS[tile.rnd > 0.5 ? 1 : 0];
    const side = coast ? '#dcbf8a' : '#c9a172';
    if (!game.isActive(x, y + 1)) poly(ctx, [p.x - HW, p.y - lift, p.x, p.y + HH - lift, p.x, p.y + HH, p.x - HW, p.y], shade(side, 0.95));
    if (!game.isActive(x + 1, y)) poly(ctx, [p.x, p.y + HH - lift, p.x + HW, p.y - lift, p.x + HW, p.y, p.x, p.y + HH], shade(side, 0.75));
    diamond(ctx, p.x, p.y - lift, 1.005, top);
    if (!coast && tile.rnd > 0.85 && !tile.node) {
      // little flowers for texture
      ctx.fillStyle = tile.rnd > 0.93 ? '#fff6d8' : '#f6a6c1';
      ctx.fillRect(p.x - 6, p.y - lift - 2, 2, 2);
      ctx.fillRect(p.x + 5, p.y - lift + 3, 2, 2);
    }
    if (game.roads.has(i)) this.drawRoad(x, y, p.x, p.y - lift, tile.rnd);
    if (this.s.ghost) {
      // a faint grid while building
      ctx.strokeStyle = 'rgba(40,60,20,0.12)';
      ctx.lineWidth = 1;
      diamondPath(ctx, p.x, p.y - lift, 1);
      ctx.stroke();
    }
  }

  /** Cobblestone path with arms toward linked neighbours (roads, buildings). */
  private drawRoad(x: number, y: number, cx: number, cy: number, rnd: number) {
    const { ctx, game, ghost } = this.s;
    const r = 0.2;
    const P = (u: number, v: number) => [cx + (u - v) * HW, cy + (u + v) * HH];
    const quad = (u0: number, u1: number, v0: number, v1: number, c: string) =>
      poly(ctx, [...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1)], c);
    const links = this.roadArms(x, y, r);
    const warn = (ghost === 'road' || ghost === 'demolish') && !game.isConnectedRoad(x, y);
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

  /** Road arms as (u0, u1, v0, v1) rectangles in tile space, one per linked neighbour. */
  private roadArms(x: number, y: number, r: number) {
    const { game } = this.s;
    const linked = (dx: number, dy: number) => game.isRoad(x + dx, y + dy) || !!game.buildingAt(x + dx, y + dy);
    const arms: [number, number, number, number][] = [];
    if (linked(1, 0)) arms.push([r, 0.5, -r, r]);
    if (linked(-1, 0)) arms.push([-0.5, -r, -r, r]);
    if (linked(0, 1)) arms.push([-r, r, r, 0.5]);
    if (linked(0, -1)) arms.push([-r, r, -0.5, -r]);
    return arms;
  }
}
