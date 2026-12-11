// Rival islands: islands out at sea that grow like the player's, stage by stage, with roads and every kind of building;
// they attack the player, their land grows until it meets the player's, and a conquered one is annexed.
import { BUILDINGS, RIVAL, STAGES, type BuildingId, type NodeType } from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import { CENTER, generateIsland, hash2, islandCentres } from './island';
import { DIRS4, tileIndex, type GameEvent } from './types';

const LAST_STAGE = STAGES.length - 1;
/** Defenders a rival replaces each second. */
const RIVAL_HEAL = 1 / 30;
/** A rival held back by its cap still grows this far toward its next stage, so its town keeps filling in. */
const CAPPED_PROGRESS = 0.8;
/** The harbor faces this far round from the player's island (radians), clear of the land that grows toward it. */
const HARBOR_TURN = 0.9;
/** Streets run along every n-th row and column from the agora. */
const STREET_SPACING = 5;
/** Streets reach this far past the outermost building, in tiles. */
const STREET_REACH = 1.5;

/** What a rival builds, in turn: mostly homes, with farms, raw materials, workshops and public buildings between. */
type Category = 'house' | 'food' | 'resource' | 'workshop' | 'civic';
const SCHEDULE: Category[] = ['house', 'food', 'house', 'resource', 'workshop', 'house', 'food', 'civic', 'house', 'workshop'];
const CATEGORIES: Record<Category, BuildingId[]> = {
  house: ['house'],
  food: ['garden', 'orchard', 'olivegrove', 'vineyard', 'fold', 'fishery'],
  resource: ['woodcutter', 'quarry', 'mine'],
  workshop: ['mill', 'oilpress', 'winery', 'weaver', 'sawmill', 'kiln', 'foundry', 'papermaker', 'scriptorium'],
  civic: ['storehouse', 'barracks', 'school', 'academy', 'shrine', 'fountain', 'statue', 'cypresses', 'lighthouse'],
};

/** A stretch of the border: the player's tile (x, y) and the rival's tile next to it at (x + dx, y + dy). */
export interface BorderEdge {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface RivalTile {
  x: number;
  y: number;
  /** Noise-perturbed distance from the rival's centre, as on the player's island: the town fills tiles in this order. */
  dist: number;
  /** Stage from which the tile is land. */
  from: number;
  node: NodeType | null;
  rnd: number;
}

export interface RivalBuilding {
  type: BuildingId;
  x: number;
  y: number;
  /** Stable per-building variation. */
  variant: number;
  /** Tile direction of the sea, for buildings on the shore. */
  water?: [number, number];
}

export interface RivalSave {
  stage: number;
  progress: number;
  /** Conquered and annexed by the player: its land, roads and buildings are the player's (and in the save as theirs). */
  annexed?: boolean;
  /** Older saves: conquered when that made it pay tribute; it is annexed on loading. */
  tributary?: boolean;
}

interface Layout {
  key: string;
  buildings: RivalBuilding[];
  roads: Set<string>;
  /** Trees, rocks, bushes and copper still standing on its land. */
  nodes: RivalTile[];
  harbor: RivalTile;
}

const key = (x: number, y: number) => `${x},${y}`;

export class Rival {
  stage = 0;
  /** Seconds grown toward the next stage. */
  progress = 0;
  /** Conquered by the player: its land, roads and buildings are now part of the player's island. */
  annexed = false;
  /** Defenders lost and not yet replaced. */
  wounded = 0;
  /** Where its land meets the player's, once it does. */
  border: BorderEdge[] = [];
  /** Every tile that can become land, nearest the centre first. */
  readonly tiles: RivalTile[];
  private byKey = new Map<string, RivalTile>();
  private land = new Set<string>();
  private cache: Layout | null = null;

  constructor(
    readonly index: number,
    readonly name: string,
    readonly color: string,
    /** Centre tile, and the world seed its island is generated from. */
    readonly x: number,
    readonly y: number,
    private seed: number,
  ) {
    for (const t of generateIsland(seed, index + 1)) {
      if (!t.land) continue;
      const from = STAGES.findIndex((s) => t.dist <= s.radius);
      if (from >= 0) this.byKey.set(key(t.x, t.y), { x: t.x, y: t.y, dist: t.dist, from, node: t.node, rnd: t.rnd });
    }
    this.tiles = [...this.byKey.values()].sort((a, b) => a.dist - b.dist);
    this.refresh();
  }

  isLand(x: number, y: number) {
    return this.land.has(key(x, y));
  }
  /** Land tiles, nearest the centre first: none once annexed, when they are the player's. */
  landTiles() {
    return this.annexed ? [] : this.tiles.filter((t) => t.from <= this.stage);
  }
  /** Its land has reached the player's. */
  get bordering() {
    return this.border.length > 0;
  }
  /** Defenders standing ready. */
  get garrison() {
    return Math.max(0, this.fullGarrison - this.wounded);
  }
  /** Defenders it keeps when none are lost. */
  get fullGarrison() {
    return Math.round(RIVAL.garrison[this.stage] * difficulty.spec.garrison);
  }
  /** Share of the way to the next stage. */
  get growth() {
    return this.stage >= LAST_STAGE ? 1 : Math.min(1, this.progress / RIVAL.stageTime);
  }

  /** Unit vector from this island toward the player's. */
  get towardPlayer(): [number, number] {
    const d = Math.hypot(CENTER - this.x, CENTER - this.y);
    return [(CENTER - this.x) / d, (CENTER - this.y) / d];
  }
  /** The shore tile facing the player's island, off to one side, where its ships put out from. */
  get harbor(): RivalTile {
    return this.layout().harbor;
  }
  /** Where its ships set off from and come home to, just off the harbor, in tile coordinates. */
  get mooring(): [number, number] {
    const [wx, wy] = this.seaSide(this.harbor) ?? this.towardPlayer;
    return [this.harbor.x + wx, this.harbor.y + wy];
  }
  /** Where an army coming overland reaches the island: its side of the border nearest the line between the two centres. */
  get landfall(): [number, number] {
    const [ux, uy] = this.towardPlayer;
    const across = (e: BorderEdge) => Math.abs(-(e.x - this.x) * uy + (e.y - this.y) * ux);
    const e = [...this.border].sort((a, b) => across(a) - across(b))[0];
    return e ? [e.x + e.dx, e.y + e.dy] : [this.x, this.y];
  }
  /** The direction the harbor faces: turned off the line to the player's island, always to the same side. */
  private get harborDir(): [number, number] {
    const [ux, uy] = this.towardPlayer;
    const [c, s] = [Math.cos(HARBOR_TURN), Math.sin(HARBOR_TURN)];
    return [ux * c - uy * s, ux * s + uy * c];
  }

  buildings(): RivalBuilding[] {
    return this.layout().buildings;
  }
  roads(): ReadonlySet<string> {
    return this.layout().roads;
  }
  isRoad(x: number, y: number) {
    return this.layout().roads.has(key(x, y));
  }
  nodes(): RivalTile[] {
    return this.layout().nodes;
  }

  private isCoast(t: RivalTile) {
    return DIRS4.some(([dx, dy]) => !this.isLand(t.x + dx, t.y + dy));
  }
  /** The water side of a shore tile that best faces the harbor's direction. */
  private seaSide(t: RivalTile): [number, number] | null {
    const [hx, hy] = this.harborDir;
    const open = DIRS4.filter(([dx, dy]) => !this.isLand(t.x + dx, t.y + dy));
    return open.reduce<[number, number] | null>((best, d) => (!best || d[0] * hx + d[1] * hy > best[0] * hx + best[1] * hy ? d : best), null);
  }
  private onStreet(t: { x: number; y: number }) {
    const m = (v: number) => ((v % STREET_SPACING) + STREET_SPACING) % STREET_SPACING;
    return m(t.x - this.x) === 0 || m(t.y - this.y) === 0;
  }
  private adjacentNodes(t: RivalTile, type: NodeType) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const o = this.byKey.get(key(t.x + dx, t.y + dy));
        if ((dx || dy) && o && o.from <= this.stage && o.node === type) n++;
      }
    return n;
  }

  /** Stage at which the k-th building goes up: buildings never change type as the island grows. */
  private builtAt(k: number) {
    let s = 0;
    while (s < LAST_STAGE && RIVAL.buildings[s + 1] <= k) s++;
    return s;
  }

  /** Buildings the rival has now: those of its stage, and more as it grows toward the next. */
  private buildingCount() {
    const now = RIVAL.buildings[this.stage];
    const next = RIVAL.buildings[Math.min(LAST_STAGE, this.stage + 1)];
    return now + Math.floor(this.growth * (next - now));
  }

  /** Which building goes on a tile as the k-th one, following the same placement rules as the player's; null if none fits. */
  private pick(t: RivalTile, k: number, counts: Map<BuildingId, number>): BuildingId | null {
    const stage = Math.min(this.stage, this.builtAt(k));
    const coast = this.isCoast(t);
    const fits = (type: BuildingId) => {
      const def = BUILDINGS[type];
      if (def.stage > stage || (def.maxCount && (counts.get(type) ?? 0) >= def.maxCount)) return false;
      if (def.placement === 'coast' ? !coast : def.placement === 'grass' && coast) return false;
      return !def.needsAdjacent || this.adjacentNodes(t, def.needsAdjacent) > 0;
    };
    for (const cat of [SCHEDULE[k % SCHEDULE.length], 'house'] as Category[]) {
      const options = CATEGORIES[cat].filter(fits);
      if (options.length) return options[Math.floor(hash2(t.x, t.y, this.seed + 990 + k) * options.length)];
    }
    return null;
  }

  /** The agora in the middle, a harbor facing the player, a grid of streets and buildings along them, filling outward. */
  private layout(): Layout {
    const count = this.buildingCount();
    const k0 = `${this.stage}|${count}`;
    if (this.cache?.key === k0) return this.cache;
    const land = this.landTiles();
    const harbor = this.findHarbor(land);
    const buildings: RivalBuilding[] = [{ type: 'hall', x: this.x, y: this.y, variant: 0 }];
    if (this.stage >= 1) buildings.push({ type: 'harbor', x: harbor.x, y: harbor.y, variant: 1, water: this.seaSide(harbor) ?? undefined });
    const streetTile = (x: number, y: number) => this.isLand(x, y) && this.onStreet({ x, y });
    const taken = new Set(buildings.map((b) => key(b.x, b.y)));
    const counts = new Map<BuildingId, number>();
    const civic = buildings.length;
    let reach = 0;
    for (const t of land) {
      if (buildings.length - civic >= count) break;
      if (taken.has(key(t.x, t.y)) || t.node || this.onStreet(t) || !DIRS4.some(([dx, dy]) => streetTile(t.x + dx, t.y + dy))) continue;
      const k = buildings.length - civic;
      const type = this.pick(t, k, counts);
      if (!type) continue;
      counts.set(type, (counts.get(type) ?? 0) + 1);
      taken.add(key(t.x, t.y));
      reach = t.dist;
      buildings.push({ type, x: t.x, y: t.y, variant: this.index * 1000 + k, water: BUILDINGS[type].placement === 'coast' ? (this.seaSide(t) ?? undefined) : undefined });
    }
    const roads = new Set(
      land.filter((t) => t.dist <= reach + STREET_REACH && this.onStreet(t) && !taken.has(key(t.x, t.y))).map((t) => key(t.x, t.y)),
    );
    const nodes = land.filter((t) => t.node && !roads.has(key(t.x, t.y)) && !taken.has(key(t.x, t.y)));
    this.cache = { key: k0, buildings, roads, nodes, harbor };
    return this.cache;
  }

  /** The tile of the island's shore furthest out in the harbor's direction. */
  private findHarbor(land: RivalTile[]) {
    const [hx, hy] = this.harborDir;
    const reach = (t: RivalTile) => (t.x - this.x) * hx + (t.y - this.y) * hy;
    const shore = land.filter((t) => !t.node && this.isCoast(t));
    return shore.reduce((best, t) => (reach(t) > reach(best) ? t : best), shore[0] ?? land[0] ?? this.tiles[0]);
  }

  /** Grows by `dt` seconds, never past stage `cap`. Returns true when it reaches a new stage. */
  grow(dt: number, cap: number) {
    if (this.stage >= LAST_STAGE) return false;
    if (this.stage >= cap) {
      this.progress = Math.min(Math.max(this.progress, 0) + dt, RIVAL.stageTime * CAPPED_PROGRESS);
      return false;
    }
    this.progress += dt;
    if (this.progress < RIVAL.stageTime) return false;
    this.stage++;
    this.progress = 0;
    this.refresh();
    return true;
  }

  /** Gains or loses growth after a raid; it never falls back a stage. */
  addGrowth(seconds: number) {
    this.progress = Math.max(0, this.progress + seconds);
  }

  /** The player takes it over: it stops growing and its land is no longer its own. */
  annex() {
    this.annexed = true;
    this.border = [];
    this.refresh();
  }

  load(s: RivalSave) {
    this.stage = Math.max(0, Math.min(LAST_STAGE, s.stage));
    this.progress = s.progress;
    this.annexed = !!s.annexed;
    this.refresh();
  }

  /** Lost defenders are slowly replaced. */
  heal(dt: number) {
    this.wounded = Math.max(0, this.wounded - dt * RIVAL_HEAL);
  }

  private refresh() {
    this.land = new Set(this.landTiles().map((t) => key(t.x, t.y)));
    this.cache = null;
  }
}

export class Rivals {
  readonly list: Rival[];
  /** No news of the rivals while time away from the game is caught up. */
  quiet = false;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
    /** Called when a rival's land changes, so the player's map can take it into account. */
    private onLand: () => void,
  ) {
    const seed = game.seed;
    const names = [...RIVAL.names].sort((a, b) => hash2(a.length, a.charCodeAt(0), seed) - hash2(b.length, b.charCodeAt(0), seed));
    const centres = islandCentres(seed).slice(1);
    this.list = RIVAL.colors.map((color, i) => new Rival(i, names[i], color, centres[i][0], centres[i][1], seed));
  }

  /** The rival whose land covers a tile, if any. */
  landAt(x: number, y: number): Rival | null {
    return this.list.find((r) => r.isLand(x, y)) ?? null;
  }

  /** Tiles on the player's map covered by rival land. */
  foreignTiles() {
    const out: number[] = [];
    for (const r of this.list) for (const t of r.landTiles()) out.push(tileIndex(t.x, t.y));
    return out;
  }

  /** Works out where each rival's land touches the player's, announcing borders that have just formed. */
  refreshBorders(announce = true) {
    for (const r of this.list) {
      const was = r.bordering;
      r.border = [];
      for (const t of r.landTiles())
        for (const [dx, dy] of DIRS4) if (this.game.isActive(t.x + dx, t.y + dy)) r.border.push({ x: t.x + dx, y: t.y + dy, dx: -dx, dy: -dy });
      if (announce && !was && r.bordering && !this.quiet)
        this.notify({ type: 'toast', text: `The land of ${r.name} now meets your island: a wall marks the border, and armies can cross it.`, kind: 'info' });
    }
  }

  /** Highest stage each rival may reach while the player is at their current stage. */
  private cap(r: Rival) {
    return Math.max(0, Math.min(LAST_STAGE, this.game.stage + difficulty.spec.lead + RIVAL.offsets[r.index]));
  }

  tick(dt: number) {
    const rate = difficulty.spec.growth * this.game.bonuses.rivalGrowthMult;
    for (const r of this.free) {
      r.heal(dt);
      if (!r.grow(dt * rate, this.cap(r))) continue;
      this.onLand();
      if (!this.quiet) this.notify({ type: 'toast', text: `${r.name}, a rival island, has grown into a ${STAGES[r.stage].name}.`, kind: 'info' });
    }
  }

  /** Rivals not yet annexed. */
  get free() {
    return this.list.filter((r) => !r.annexed);
  }

  /**
   * Saves from before the rivals existed: each one starts a stage below where it may grow.
   * Returns the rivals an older save had made tributaries, which are to be annexed now.
   */
  load(saved: RivalSave[] | undefined): Rival[] {
    this.list.forEach((r, i) => r.load(saved?.[i] ?? { stage: this.cap(r) - 1, progress: 0 }));
    return this.list.filter((r, i) => saved?.[i]?.tributary && !r.annexed);
  }
  toSave(): RivalSave[] {
    return this.list.map((r) => ({ stage: r.stage, progress: r.progress, ...(r.annexed ? { annexed: true } : {}) }));
  }

  /** A free rival strong enough to raid, picked at random with the stronger ones likelier; null if none is. */
  raider(minStage: number): Rival | null {
    const able = this.free.filter((r) => r.stage >= minStage);
    let roll = Math.random() * able.reduce((n, r) => n + r.stage, 0);
    for (const r of able) if ((roll -= r.stage) < 0) return r;
    return able[0] ?? null;
  }

  /** Raiders coming home with loot speed their island's growth; raiders lost slow it. */
  afterRaid(r: Rival, plunder: number, losses: number) {
    r.addGrowth(plunder * RIVAL.lootGain - losses * RIVAL.defeatLoss);
  }
}
