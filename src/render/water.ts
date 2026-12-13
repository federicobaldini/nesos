// Water layer: the sea's shallows, wave glints and starlight, and the foam ring along the coasts of the island and its rivals.
import { SIZE, hash2, type Tile } from '../game/island';
import type { Game } from '../game/game';
import type { RivalTile } from '../game/rivals';
import { DIRS4, tileCoords } from '../game/types';
import { HH, HW, shade } from './art/primitives';
import { inView, iso, type Scene } from './view';

/** Water shades by depth: 1-2 = shallows, 3 = submerged future land. */
const SHALLOW = ['', '#2f9fcf', '#4cc0da', '#3aaad3'];
/** Shallow tiles are drawn a touch larger, so no seam shows between them. */
const SHALLOW_SCALE = 1.02;
/** Sea tiles drawn beyond the map edge so the water reaches the screen border. */
const SEA_MARGIN = 24;
/**
 * Waves, glints and stars are bucketed into a few brightness steps so each step is one fill:
 * a handful of draw calls per frame instead of one per tile, with no visible banding.
 */
const SHADE_STEPS = 6;
const GLINT_STEPS = 4;
const STAR_STEPS = 5;
/** Share of open-sea tiles that catch starlight at night. */
const STAR_CHANCE = 0.05;

interface Star {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

export class Water {
  private shallow = new Uint8Array(SIZE * SIZE);
  /** Shallows around the rival islands, by "x,y", and the rival stages they were worked out for. */
  private rivalShallow = new Map<string, number>();
  private rivalStages = '';
  /** Rival land with water beside it, where foam breaks. */
  private rivalCoast: RivalTile[] = [];
  /** The player's coast tiles, and the map revision they were found for. */
  private coast: { revision: number; tiles: Tile[] } | null = null;
  private stars: Star[] = [];

  constructor(private s: Scene) {
    this.computeShallow();
  }

  /** Shallows follow the coast, so they change when new land rises. */
  computeShallow() {
    const g = this.s.game;
    this.stars = [];
    this.computeRivalShallow();
    for (let i = 0; i < this.shallow.length; i++) {
      const [x, y] = tileCoords(i);
      if (g.isActive(x, y)) this.shallow[i] = 0;
      else if (g.tiles[i].land) this.shallow[i] = 3;
      else this.shallow[i] = this.shoreDepth(x, y);
    }
    for (let y = -SEA_MARGIN; y < SIZE + SEA_MARGIN; y++)
      for (let x = -SEA_MARGIN; x < SIZE + SEA_MARGIN; x++) if (this.depth(x, y) === 0 && hash2(x, y, 7) < STAR_CHANCE) this.stars.push(this.star(x, y));
  }

  private star(x: number, y: number): Star {
    const p = iso(x, y);
    return {
      x: p.x + (hash2(x, y, 13) - 0.5) * 20,
      y: p.y + (hash2(x, y, 15) - 0.5) * 8,
      speed: 1.5 + hash2(x, y, 9) * 2,
      phase: hash2(x, y, 11) * 6,
    };
  }

  /** 2 right next to a rival's land, 1 two tiles out. */
  private computeRivalShallow() {
    const rivals = this.s.game.rivals.free;
    this.rivalStages = rivalKey(this.s.game);
    this.rivalShallow.clear();
    this.rivalCoast = rivals.flatMap((r) => r.landTiles().filter((t) => isRivalCoast(this.s.game, t.x, t.y)));
    for (const r of rivals)
      for (const t of r.landTiles())
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const [x, y] = [t.x + dx, t.y + dy];
            if (this.s.game.isGround(x, y)) continue;
            const k = `${x},${y}`;
            const d = Math.max(Math.abs(dx), Math.abs(dy)) <= 1 ? 2 : 1;
            if (d > (this.rivalShallow.get(k) ?? 0)) this.rivalShallow.set(k, d);
          }
  }

  private depth(x: number, y: number) {
    const own = this.s.game.inBounds(x, y) ? this.shallow[y * SIZE + x] : 0;
    return own || (this.rivalShallow.get(`${x},${y}`) ?? 0);
  }

  /** 2 right next to the island, 1 two tiles out, 0 in open water. */
  private shoreDepth(x: number, y: number) {
    let best = 0;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        if (this.s.game.isActive(x + dx, y + dy)) best = Math.max(best, Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 2 : 1);
    return best;
  }

  draw(t: number, night: number) {
    if (rivalKey(this.s.game) !== this.rivalStages) this.computeShallow();
    const shades = Array.from({ length: SHALLOW.length * SHADE_STEPS }, () => new Path2D());
    const glints = Array.from({ length: GLINT_STEPS }, () => new Path2D());
    const b = this.visibleTiles();
    for (let y = b.y0; y <= b.y1; y++)
      for (let x = b.x0; x <= b.x1; x++) {
        const p = iso(x, y);
        if (!inView(this.s, p.x, p.y, HH * SHALLOW_SCALE, HH * SHALLOW_SCALE, HW * SHALLOW_SCALE)) continue;
        const s = this.depth(x, y);
        const wave = Math.sin(t * 1.1 + x * 0.8 + y * 0.45) * 0.5 + 0.5;
        if (s > 0) addDiamond(shades[s * SHADE_STEPS + Math.min(SHADE_STEPS - 1, Math.floor(wave * SHADE_STEPS))], p.x, p.y, SHALLOW_SCALE);
        else if (wave > 0.75 && night <= 0.05) addDiamond(glints[Math.min(GLINT_STEPS - 1, Math.floor((wave - 0.75) * 4 * GLINT_STEPS))], p.x, p.y, 0.9);
      }
    const { ctx } = this.s;
    shades.forEach((path, i) => {
      const depth = Math.floor(i / SHADE_STEPS);
      if (!depth) return;
      ctx.fillStyle = shade(SHALLOW[depth], 0.96 + ((i % SHADE_STEPS) + 0.5) / SHADE_STEPS * 0.08);
      ctx.fill(path);
    });
    glints.forEach((path, i) => {
      ctx.fillStyle = `rgba(255,255,255,${((i + 0.5) / GLINT_STEPS) * 0.25 * 0.22})`;
      ctx.fill(path);
    });
    if (night > 0.05) this.drawStars(t, night);
    this.drawFoam(t);
  }

  /** The tiles whose diamonds can reach the screen, within the sea drawn around the map. */
  private visibleTiles() {
    const v = this.s.view;
    // a tile's centre sits at ((x - y) * HW, (x + y) * HH): bound x - y and x + y by the view, with a tile to spare
    const [d0, d1] = [Math.floor(v.x0 / HW) - 1, Math.ceil(v.x1 / HW) + 1];
    const [s0, s1] = [Math.floor(v.y0 / HH) - 1, Math.ceil(v.y1 / HH) + 1];
    const lo = -SEA_MARGIN;
    const hi = SIZE + SEA_MARGIN - 1;
    const c = (n: number) => Math.max(lo, Math.min(hi, n));
    return { x0: c(Math.floor((s0 + d0) / 2)), x1: c(Math.ceil((s1 + d1) / 2)), y0: c(Math.floor((s0 - d1) / 2)), y1: c(Math.ceil((s1 - d0) / 2)) };
  }

  /** Starlight twinkling on the dark sea. */
  private drawStars(t: number, night: number) {
    const paths = Array.from({ length: STAR_STEPS }, () => new Path2D());
    for (const st of this.stars) {
      if (!inView(this.s, st.x, st.y, 2, 2)) continue;
      const tw = Math.sin(t * st.speed + st.phase) * 0.5 + 0.5;
      paths[Math.min(STAR_STEPS - 1, Math.floor(tw * STAR_STEPS))].rect(st.x - 0.75, st.y - 0.75, 1.5, 1.5);
    }
    const { ctx } = this.s;
    paths.forEach((path, i) => {
      ctx.fillStyle = `rgba(255,250,225,${night * ((i + 0.5) / STAR_STEPS) * 0.9})`;
      ctx.fill(path);
    });
  }

  /** Foam ring hugging the coast. */
  private drawFoam(t: number) {
    const { ctx, game } = this.s;
    const path = new Path2D();
    if (this.coast?.revision !== game.mapRevision) this.coast = { revision: game.mapRevision, tiles: game.tiles.filter((t) => game.isCoast(t.x, t.y)) };
    for (const tile of this.coast.tiles) {
      const p = iso(tile.x, tile.y);
      if (inView(this.s, p.x, p.y, HH * 2, HH * 2, HW * 2)) addDiamond(path, p.x, p.y + 2, 1.18 + Math.sin(t * 2 + tile.rnd * 6) * 0.04);
    }
    for (const tile of this.rivalCoast) {
      const p = iso(tile.x, tile.y);
      if (inView(this.s, p.x, p.y, HH * 2, HH * 2, HW * 2)) addDiamond(path, p.x, p.y + 2, 1.18 + Math.sin(t * 2 + tile.rnd * 6) * 0.04);
    }
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.sin(t * 2) * 0.08})`;
    ctx.fill(path);
  }
}

/** What the rival islands' shallows depend on: which are still rivals, and their stages. */
const rivalKey = (game: Game) => game.rivals.free.map((r) => `${r.index}:${r.stage}`).join();

/** Rival land with water on at least one side. */
export function isRivalCoast(game: Game, x: number, y: number) {
  return DIRS4.some(([dx, dy]) => !game.isGround(x + dx, y + dy));
}

function addDiamond(path: Path2D, x: number, y: number, k: number) {
  path.moveTo(x, y - HH * k);
  path.lineTo(x + HW * k, y);
  path.lineTo(x, y + HH * k);
  path.lineTo(x - HW * k, y);
  path.closePath();
}
