// Object layer: everything standing on the island (nodes, buildings, boats, workers, walkers), drawn back to front.
import { BUILDINGS, type BuildingId } from '../game/defs';
import type { Building } from '../game/types';
import { SIZE, type Tile } from '../game/island';
import { artFps, artKey, artMotion, drawBuilding, type BuildingArtOpts } from './art/buildings';
import { drawNode } from './art/nodes';
import { boatItem } from './boats';
import { raidItems } from './raiders';
import { BUILDING_BOX, MovingSprites, PeopleSprites, SpriteCache } from './sprites';
import { Traffic } from './traffic';
import { LAND_H, clamp, easeOutBack, inView, iso, type DrawItem, type Scene } from './view';

/** Seconds a clicked node wobbles. */
const WOBBLE_TIME = 0.5;
/** Seconds a newly placed building takes to pop up. */
const POP_TIME = 0.35;
/** Most workers drawn in front of one building. */
const MAX_SHOWN_WORKERS = 4;
/** Where each hoplite on duty drills in the barracks yard, from the building's anchor, back to front. */
const DRILL_RANKS: [number, number][] = [
  [-6, 8],
  [1, 11.5],
  [-13, 11.5],
  [-6, 15],
];
/** Opacity of what is not picked out while building types are highlighted. */
const FADED_NODE = 0.45;
const FADED_BUILDING = 0.3;
const GHOST_ALPHA = 0.6;
/** How far sprites reach around their ground point, in world pixels, for skipping those off screen. */
const SPRITE_REACH = { above: 150, below: 30, side: 100 };

export class ObjectLayer {
  /** Tiles whose node was just clicked: the time of the click. */
  private wobble = new Map<number, number>();
  /** Buildings just placed: the time they were placed. */
  private placed = new Map<number, number>();
  private traffic: Traffic;
  private sprites = new SpriteCache(BUILDING_BOX);
  private moving = new MovingSprites();
  private people = new PeopleSprites();

  constructor(private s: Scene) {
    this.traffic = new Traffic(s, this.people);
  }

  wobbleTile(tx: number, ty: number) {
    this.wobble.set(ty * SIZE + tx, this.s.now);
  }
  popBuilding(b: Building) {
    this.placed.set(b.id, this.s.now);
  }

  draw(t: number) {
    const items: DrawItem[] = [];
    const { game } = this.s;
    for (const tile of game.tiles) {
      const it = this.nodeItem(tile, t);
      if (it) items.push(it);
    }
    for (const b of game.buildings) {
      const p = iso(b.x, b.y);
      const gy = p.y - this.s.lift[b.y * SIZE + b.x];
      if (!this.visible(p.x, gy)) continue;
      items.push(this.buildingItem(b, gy, t), ...this.workerItems(b, gy, t));
      const boat = boatItem(this.s, b, gy, t);
      if (boat) items.push(boat);
    }
    const ghost = this.ghostItem(t);
    if (ghost) items.push(ghost);
    for (const it of this.traffic.items(t)) if (this.visible(it.px, it.py)) items.push(it);
    for (const it of raidItems(this.s, this.people, t)) if (this.visible(it.px, it.py)) items.push(it);
    items.sort((a, b) => a.d - b.d || a.x - b.x);
    for (const it of items) it.fn();
  }

  private visible(x: number, y: number) {
    return inView(this.s, x, y, SPRITE_REACH.above, SPRITE_REACH.below, SPRITE_REACH.side);
  }

  private nodeItem(tile: Tile, t: number): DrawItem | null {
    const { ctx, game } = this.s;
    const node = tile.node;
    if (!node || !game.isActive(tile.x, tile.y)) return null;
    const i = tile.y * SIZE + tile.x;
    if (this.s.lift[i] <= -4) return null;
    const p = iso(tile.x, tile.y);
    const gy = p.y - this.s.lift[i];
    if (!this.visible(p.x, gy)) return null;
    const wob = this.wobbleOffset(i, t);
    const fade = this.s.highlight.size > 0;
    return {
      d: tile.x + tile.y,
      x: tile.x,
      fn: () => {
        if (fade) ctx.globalAlpha = FADED_NODE;
        drawNode(ctx, node, p.x, gy, tile.rnd, wob, t);
        ctx.globalAlpha = 1;
      },
    };
  }

  private wobbleOffset(i: number, t: number) {
    const start = this.wobble.get(i);
    if (start === undefined) return 0;
    const age = t - start;
    if (age > WOBBLE_TIME) {
      this.wobble.delete(i);
      return 0;
    }
    return Math.sin(age * 40) * 4 * (1 - age / WOBBLE_TIME);
  }

  private buildingItem(b: Building, gy: number, t: number): DrawItem {
    const { ctx, game, highlight } = this.s;
    const p = iso(b.x, b.y);
    const scale = this.popScale(b, t);
    const opts: BuildingArtOpts = { stage: game.stage, variant: b.id, working: b.status === 'ok' };
    const motion = artMotion(b.type, opts.working);
    const zoom = this.s.cam.zoom * this.s.dpr;
    return {
      d: b.x + b.y,
      x: b.x,
      fn: () => {
        ctx.save();
        ctx.translate(p.x, gy);
        ctx.scale(1, scale);
        if (highlight.size && !highlight.has(b.type)) ctx.globalAlpha = FADED_BUILDING;
        if (motion === 'still') this.sprites.draw(ctx, artKey(b.type, opts), 0, 0, zoom, (c) => drawBuilding(c, b.type, 0, 0, 0, opts));
        else if (motion === 'shared') this.moving.draw(ctx, artKey(b.type, opts), 0, 0, t, artFps(b.type), zoom, (c, ft) => drawBuilding(c, b.type, 0, 0, ft, opts));
        else drawBuilding(ctx, b.type, 0, 0, t, opts);
        ctx.restore();
      },
    };
  }

  /** Vertical scale of a building popping up after being placed. */
  private popScale(b: Building, t: number) {
    const start = this.placed.get(b.id);
    if (start === undefined) return 1;
    const k = clamp((t - start) / POP_TIME, 0, 1);
    if (k >= 1) this.placed.delete(b.id);
    return easeOutBack(k);
  }

  /** Workers busy in front of their building. */
  private workerItems(b: Building, gy: number, t: number): DrawItem[] {
    const n = Math.min(MAX_SHOWN_WORKERS, b.assigned);
    if (!n || b.status !== 'ok' || BUILDINGS[b.type].depot) return [];
    const p = iso(b.x, b.y);
    if (b.type === 'barracks') return this.hopliteItems(b, p.x, gy, t);
    return Array.from({ length: n }, (_, i) => ({
      d: b.x + b.y + 0.4,
      x: b.x,
      fn: () => this.people.draw(this.s.ctx, p.x - 12 + i * 9, gy + 9 - i * 2, t, b.id * 3 + i, 'work', this.s.cam.zoom * this.s.dpr),
    }));
  }

  /** One hoplite drilling in the yard for each soldier on duty; the yard is empty while they fight raiders. */
  private hopliteItems(b: Building, x: number, gy: number, t: number): DrawItem[] {
    if (this.s.game.raids.ashore) return [];
    return DRILL_RANKS.slice(0, b.assigned).map(([dx, dy]) => ({
      d: b.x + b.y + 0.4,
      x: b.x,
      fn: () => this.people.drawHoplite(this.s.ctx, x + dx, gy + dy, t, this.s.cam.zoom * this.s.dpr),
    }));
  }

  /** Translucent preview of the building about to be placed under the cursor. */
  private ghostItem(t: number): DrawItem | null {
    const { ctx, game, hover: h, ghost } = this.s;
    if (!ghost || ghost === 'road' || ghost === 'demolish' || !h || !game.isActive(h.x, h.y)) return null;
    if (game.tileAt(h.x, h.y)!.node || game.buildingAt(h.x, h.y) || game.isRoad(h.x, h.y)) return null;
    const type: BuildingId = ghost;
    const p = iso(h.x, h.y);
    const wd = BUILDINGS[type].placement === 'coast' ? game.waterDir(h.x, h.y) : null;
    return {
      d: h.x + h.y + 0.5,
      x: h.x,
      fn: () => {
        ctx.globalAlpha = GHOST_ALPHA;
        drawBuilding(ctx, type, p.x, p.y - LAND_H, t, {
          stage: game.stage,
          variant: 0,
          working: false,
          water: wd ? iso(wd[0], wd[1]) : undefined,
        });
        ctx.globalAlpha = 1;
      },
    };
  }
}
