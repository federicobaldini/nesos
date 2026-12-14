// Object layer: everything standing on the island (nodes, buildings, boats, workers, walkers) and on the rival islands, drawn back to front.
import { BUILDINGS, type BuildingId, type NodeType } from '../game/defs';
import type { Rival } from '../game/rivals';
import { footprint, tileCoords, type Building } from '../game/types';
import { SIZE, type Tile } from '../game/island';
import { artFps, artKey, artMotion, drawBuilding, type BuildingArtOpts } from './art/buildings';
import { CROWN_HEIGHT, breeze, drawNode } from './art/nodes';
import { ruin } from './art/props';
import { PAL, flag } from './art/primitives';
import { borderWall } from './art/walls';
import { hash2 } from '../game/island';
import { boatItem } from './boats';
import { BoonEffects } from './boonEffects';
import { feastItems } from './feastEffects';
import { expeditionItems } from './expedition';
import { Casualties } from './battlefield';
import { isOutsideMood } from './moodView';
import { RaidLayer } from './raiders';
import { BUILDING_BOX, MovingSprites, PeopleSprites, SpriteCache, TEMPLE_BOX, startSpriteFrame } from './sprites';
import { Traffic } from './traffic';
import { LAND_H, clamp, easeOutBack, inView, iso, type DrawItem, type Scene } from './view';
import { workerSpots } from './workerSpots';

/** Seconds a clicked node wobbles. */
const WOBBLE_TIME = 0.5;
/** Seconds a newly placed building takes to pop up. */
const POP_TIME = 0.35;
/** Where each hoplite on duty drills in the barracks yard, from the building's anchor, back to front. */
const DRILL_RANKS: [number, number][] = [
  [-6, 8],
  [1, 11.5],
  [-13, 11.5],
  [-6, 15],
];
/** Opacity of what is not picked out while building types are highlighted or the happiness view is on. */
const FADED_NODE = 0.45;
const FADED_BUILDING = 0.3;
const GHOST_ALPHA = 0.6;
/** The rival's flag flies beside its Agora: offset from the Agora's anchor and pole height, in pixels. */
const RIVAL_FLAG = { x: 22, y: 4, h: 40 };
/**
 * Trees and rocks come in this many looks of each kind, so each is one stamp from the sprite cache instead of several shapes.
 * Twenty, so that the shares at which `drawNode` changes species (0.35, 0.5, 0.75) fall between two looks.
 */
const NODE_LOOKS = 20;
/** Half a border wall's thickness, as a share of a tile. */
const WALL_THICK = 0.1;
/** Share of the border's stretches that carry a tower. */
const WALL_TOWERS = 0.18;
/** How far sprites reach around their ground point, in world pixels, for skipping those off screen. */
const SPRITE_REACH = { above: 150, below: 54, side: 100 };

export class ObjectLayer {
  /** Tiles with a node on them, and the map revision they were found for. */
  private nodes: { revision: number; tiles: Tile[] } | null = null;
  /** Tiles whose node was just clicked: the time of the click. */
  private wobble = new Map<number, number>();
  /** Buildings just placed: the time they were placed. */
  private placed = new Map<number, number>();
  private traffic: Traffic;
  private boonEffects: BoonEffects;
  private sprites = new SpriteCache(BUILDING_BOX);
  private temple = new SpriteCache(TEMPLE_BOX);
  private moving = new MovingSprites();
  private people = new PeopleSprites();
  private casualties = new Casualties();
  private raids: RaidLayer;

  constructor(private s: Scene) {
    this.traffic = new Traffic(s, this.people);
    this.raids = new RaidLayer(s, this.people, this.casualties);
    this.boonEffects = new BoonEffects(s);
  }

  wobbleTile(tx: number, ty: number) {
    this.wobble.set(ty * SIZE + tx, this.s.now);
  }
  popBuilding(b: Building) {
    this.placed.set(b.id, this.s.now);
  }

  /** `t` is the island's time; wind and answers to a click keep to `Scene.now`. */
  draw(t: number) {
    startSpriteFrame();
    const items: DrawItem[] = [];
    const { game } = this.s;
    for (const tile of this.nodeTiles()) {
      const it = this.nodeItem(tile);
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
    for (const it of this.raids.items(t)) if (this.visible(it.px, it.py)) items.push(it);
    for (const it of expeditionItems(this.s, this.people, this.casualties, t)) if (this.visible(it.px, it.py)) items.push(it);
    for (const it of this.casualties.items(this.s, this.people)) if (this.visible(it.px, it.py)) items.push(it);
    items.push(...this.boonEffects.items(t), ...feastItems(this.s, t));
    for (const r of game.rivals.free) items.push(...this.rivalItems(r, t), ...this.wallItems(r));
    items.sort((a, b) => a.d - b.d || a.x - b.x);
    for (const it of items) it.fn();
  }

  /** Island tiles with a tree, rock, bush or copper on them, worked out again only when the map changes. */
  private nodeTiles(): Tile[] {
    const { game } = this.s;
    if (this.nodes?.revision !== game.mapRevision) this.nodes = { revision: game.mapRevision, tiles: game.tiles.filter((t) => t.node && game.isActive(t.x, t.y)) };
    return this.nodes.tiles;
  }

  private visible(x: number, y: number) {
    return inView(this.s, x, y, SPRITE_REACH.above, SPRITE_REACH.below, SPRITE_REACH.side);
  }

  private nodeItem(tile: Tile): DrawItem | null {
    const { ctx, game } = this.s;
    const node = tile.node;
    if (!node || !game.isActive(tile.x, tile.y)) return null;
    const i = tile.y * SIZE + tile.x;
    if (this.s.lift[i] <= -4) return null;
    const p = iso(tile.x, tile.y);
    const gy = p.y - this.s.lift[i];
    if (!this.visible(p.x, gy)) return null;
    const lean = breeze(node, tile.rnd, this.s.now) + this.wobbleOffset(i);
    const fade = this.s.highlight.size > 0 || this.s.moodView;
    return {
      d: tile.x + tile.y,
      x: tile.x,
      fn: () => {
        if (fade) ctx.globalAlpha = FADED_NODE;
        this.stampNode(node, tile.rnd, p.x, gy, lean);
        ctx.globalAlpha = 1;
      },
    };
  }

  private wobbleOffset(i: number) {
    const start = this.wobble.get(i);
    if (start === undefined) return 0;
    const age = this.s.now - start;
    if (age > WOBBLE_TIME) {
      this.wobble.delete(i);
      return 0;
    }
    return Math.sin(age * 40) * 4 * (1 - age / WOBBLE_TIME);
  }

  private buildingItem(b: Building, gy: number, t: number): DrawItem {
    const { ctx, game, highlight, moodView } = this.s;
    const faded = moodView ? isOutsideMood(b.type) : highlight.size > 0 && !highlight.has(b.type);
    const p = iso(b.x, b.y);
    const scale = this.popScale(b);
    const opts: BuildingArtOpts = { stage: game.stage, variant: b.id, working: b.status === 'ok', phase: b.wonder?.phase };
    return {
      d: b.x + b.y,
      x: b.x,
      fn: () => {
        ctx.save();
        ctx.translate(p.x, gy);
        ctx.scale(1, scale);
        if (faded) ctx.globalAlpha = FADED_BUILDING;
        this.stamp(b.type, opts, t);
        ctx.restore();
      },
    };
  }

  /** Building art at the origin, from the sprite caches when it can be. */
  private stamp(type: BuildingId, opts: BuildingArtOpts, t: number) {
    const { ctx } = this.s;
    const zoom = this.s.cam.zoom * this.s.dpr;
    const motion = artMotion(type, opts);
    if (motion === 'still') (BUILDINGS[type].size ? this.temple : this.sprites).draw(ctx, artKey(type, opts), 0, 0, zoom, (c) => drawBuilding(c, type, 0, 0, 0, opts));
    else if (motion === 'shared') this.moving.draw(ctx, artKey(type, opts), 0, 0, this.s.now, artFps(type), zoom, (c) => drawBuilding(c, type, 0, 0, t, opts));
    else drawBuilding(ctx, type, 0, 0, t, opts);
  }

  /** A tree, rock, bush or copper vein from the sprite cache, in one of a few looks, its top leaning sideways by `lean` world pixels. */
  private stampNode(node: NodeType, rnd: number, x: number, y: number, lean = 0) {
    const { ctx } = this.s;
    const look = Math.floor(rnd * NODE_LOOKS);
    const r = (look + 0.5) / NODE_LOOKS;
    // slanting the image about its foot moves the crown and keeps the trunk planted
    const slant = -lean / CROWN_HEIGHT;
    if (lean) ctx.transform(1, 0, slant, 1, -slant * y, 0);
    this.sprites.draw(ctx, `node:${node}:${look}`, x, y, this.s.cam.zoom * this.s.dpr, (c) => drawNode(c, node, 0, 0, r));
    if (lean) ctx.transform(1, 0, -slant, 1, slant * y, 0);
  }

  /**
   * The wall along a rival's border with the island: one stretch per shared tile edge. A stretch looks the same
   * wherever it stands, given which way it faces and whether it has a tower, so each is one stamp from the sprite cache.
   */
  private wallItems(r: Rival): DrawItem[] {
    const items: DrawItem[] = [];
    for (const e of r.border) {
      const [mx, my] = [e.x + e.dx / 2, e.y + e.dy / 2];
      const m = iso(mx, my);
      const gy = m.y - LAND_H;
      if (!this.visible(m.x, gy)) continue;
      const tower = hash2(e.x * 2 + e.dx, e.y * 2 + e.dy, 41) < WALL_TOWERS;
      const key = `wall:${e.dx},${e.dy}:${tower}`;
      items.push({ d: mx + my + 0.01, x: mx, fn: () => this.sprites.draw(this.s.ctx, key, m.x, gy, this.s.cam.zoom * this.s.dpr, (c) => wallStretch(c, e.dx, e.dy, tower)) });
    }
    return items;
  }

  /** A rival island's buildings, its flag and the trees, rocks and copper on its free land. */
  private rivalItems(r: Rival, t: number): DrawItem[] {
    const { ctx } = this.s;
    const items: DrawItem[] = [];
    for (const i of r.ruins.keys()) {
      const [x, y] = tileCoords(i);
      const p = iso(x, y);
      const gy = p.y - LAND_H;
      if (this.visible(p.x, gy)) items.push({ d: x + y, x, fn: () => ruin(ctx, p.x, gy) });
    }
    for (const b of r.buildings()) {
      const p = iso(b.x, b.y);
      const gy = p.y - LAND_H;
      if (!this.visible(p.x, gy)) continue;
      const water = r.waterOf(b);
      const opts: BuildingArtOpts = { stage: r.stage, variant: b.id, working: false, water: water ? iso(water[0], water[1]) : undefined };
      items.push({
        d: b.x + b.y,
        x: b.x,
        fn: () => {
          ctx.save();
          ctx.translate(p.x, gy);
          this.stamp(b.type, opts, t);
          ctx.restore();
          if (b.type === 'hall') flag(ctx, p.x + RIVAL_FLAG.x, gy + RIVAL_FLAG.y, RIVAL_FLAG.h, r.color, t);
        },
      });
    }
    for (const tile of r.nodes()) {
      const p = iso(tile.x, tile.y);
      const gy = p.y - LAND_H;
      if (this.visible(p.x, gy)) items.push({ d: tile.x + tile.y, x: tile.x, fn: () => this.stampNode(tile.node!, tile.rnd, p.x, gy) });
    }
    return items;
  }

  /** Vertical scale of a building popping up after being placed. */
  private popScale(b: Building) {
    const start = this.placed.get(b.id);
    if (start === undefined) return 1;
    const k = clamp((this.s.now - start) / POP_TIME, 0, 1);
    if (k >= 1) this.placed.delete(b.id);
    return easeOutBack(k);
  }

  /** Workers busy in front of their building. */
  private workerItems(b: Building, gy: number, t: number): DrawItem[] {
    if (!b.assigned || b.status !== 'ok' || BUILDINGS[b.type].depot) return [];
    const p = iso(b.x, b.y);
    if (b.type === 'barracks') return this.hopliteItems(b, p.x, gy, t);
    return workerSpots(b.type, b.assigned).map(([dx, dy], i) => ({
      d: b.x + b.y + 0.4,
      x: b.x,
      fn: () => this.people.draw(this.s.ctx, p.x + dx, gy + dy, t, b.id * 3 + i, 'work', this.s.cam.zoom * this.s.dpr),
    }));
  }

  /** One hoplite drilling in the yard for each soldier at home; the yard is empty while they fight raiders. */
  private hopliteItems(b: Building, x: number, gy: number, t: number): DrawItem[] {
    const { raids, expeditions } = this.s.game;
    if (raids.ashore) return [];
    return DRILL_RANKS.slice(0, expeditions.homeAt(b)).map(([dx, dy]) => ({
      d: b.x + b.y + 0.4,
      x: b.x,
      fn: () => this.people.drawSoldier(this.s.ctx, 'hoplite', 'fight', x + dx, gy + dy, t, this.s.cam.zoom * this.s.dpr),
    }));
  }

  /** Translucent preview of the building about to be placed under the cursor. */
  private ghostItem(t: number): DrawItem | null {
    const { ctx, game, hover: h, ghost } = this.s;
    if (!ghost || ghost === 'road' || ghost === 'demolish' || !h || !game.isActive(h.x, h.y)) return null;
    const type: BuildingId = ghost;
    if (footprint(type, h.x, h.y).some(([x, y]) => !game.isActive(x, y) || game.tileAt(x, y)!.node || game.buildingAt(x, y) || game.isRoad(x, y))) return null;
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

/** A stretch of border wall centred on its anchor, across the edge between two tiles one (dx, dy) step apart. */
function wallStretch(ctx: CanvasRenderingContext2D, dx: number, dy: number, tower: boolean) {
  const a = iso(dy / 2, -dx / 2);
  const b = iso(-dy / 2, dx / 2);
  borderWall(ctx, a, b, iso(dx * WALL_THICK, dy * WALL_THICK), dx ? 0.9 : 0.76, tower);
}
