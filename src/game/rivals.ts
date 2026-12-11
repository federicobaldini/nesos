// Rival islands: islands out at sea that grow stage by stage on their own, attack the player, and in the end reach the player's shore with a land bridge.
import { RIVAL, RIVAL_BUILDINGS, STAGES, TRIBUTE, type BuildingId } from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import { CENTER, fbm, hash2 } from './island';
import { DIRS4, tileIndex, type GameEvent } from './types';

/** Tiles from a rival's centre to the edge of the square where its land can rise. */
const REACH = 7;
const LAST_STAGE = STAGES.length - 1;
/** Defenders a rival replaces each second. */
const RIVAL_HEAL = 1 / 30;
/** A rival held back by its cap still grows this far toward its next stage, so its town keeps filling in. */
const CAPPED_PROGRESS = 0.8;
/** Buildings stand at least this far inside the shore, in tiles. */
const SHORE_GAP = 0.5;
/** The harbor faces this far round from the player's island (radians), clear of the land bridge. */
const HARBOR_TURN = 0.9;
/** Step along the bridge's axis when laying it out, in tiles. */
const BRIDGE_STEP = 0.25;
/** The bridge stops this far short of the player's island, so the two shores meet tile to tile. */
const BRIDGE_OVERLAP = 0.5;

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
  /** Noise-perturbed distance from the rival's centre: the rival's town fills tiles out to its radius. */
  dist: number;
  /** Stage from which the tile is land. */
  from: number;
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
  /** Conquered by the player: it pays tribute and no longer attacks. */
  tributary?: boolean;
}

export class Rival {
  stage = 0;
  /** Seconds grown toward the next stage. */
  progress = 0;
  tributary = false;
  /** Defenders lost and not yet replaced. */
  wounded = 0;
  /** Where its land meets the player's, once it does. */
  border: BorderEdge[] = [];
  /** Every tile that can become land, nearest the centre first. */
  readonly tiles: RivalTile[];
  private land = new Set<string>();
  private cache: { key: string; buildings: RivalBuilding[]; harbor: RivalTile } | null = null;

  constructor(
    readonly index: number,
    readonly name: string,
    readonly color: string,
    /** Centre tile, outside the player's map. */
    readonly x: number,
    readonly y: number,
    private seed: number,
    /** Tiles that are (or will be) the player's land: the rival's never covers them. */
    blocked: (x: number, y: number) => boolean,
  ) {
    const found = new Map<string, RivalTile>();
    const add = (tx: number, ty: number, from: number) => {
      if (from === Infinity || blocked(tx, ty)) return;
      const key = `${tx},${ty}`;
      const t = found.get(key);
      if (t) t.from = Math.min(t.from, from);
      else found.set(key, { x: tx, y: ty, dist: this.distAt(tx, ty), from, rnd: hash2(tx, ty, seed + 950 + index) });
    };
    for (let dy = -REACH; dy <= REACH; dy++)
      for (let dx = -REACH; dx <= REACH; dx++) {
        const d = this.distAt(x + dx, y + dy);
        const stage = RIVAL.radius.findIndex((r) => r >= d);
        add(x + dx, y + dy, stage < 0 ? Infinity : stage);
      }
    this.layBridge(blocked, add);
    this.tiles = [...found.values()].sort((a, b) => a.dist - b.dist);
    this.refresh();
  }

  private distAt(tx: number, ty: number) {
    return Math.hypot(tx - this.x, ty - this.y) * (0.85 + 0.3 * fbm(tx / 2.5, ty / 2.5, this.seed + 900 + this.index * 31));
  }

  /**
   * A strip of land from the centre toward the player's island, out to where the player's land begins:
   * the near half rises at bridgeStage, the rest at the stage after.
   */
  private layBridge(blocked: (x: number, y: number) => boolean, add: (x: number, y: number, from: number) => void) {
    const [ux, uy] = this.towardPlayer;
    let length = 0;
    while (length < RIVAL.distance && !blocked(Math.round(this.x + ux * length), Math.round(this.y + uy * length))) length += BRIDGE_STEP;
    const reach = RIVAL.bridgeWidth + 1.5;
    for (let a = 0; a <= length; a += BRIDGE_STEP)
      for (let p = -reach; p <= reach; p += BRIDGE_STEP) {
        const tx = Math.round(this.x + ux * a - uy * p);
        const ty = Math.round(this.y + uy * a + ux * p);
        const along = (tx - this.x) * ux + (ty - this.y) * uy;
        const across = Math.abs(-(tx - this.x) * uy + (ty - this.y) * ux);
        const width = RIVAL.bridgeWidth + fbm(tx / 2, ty / 2, this.seed + 970 + this.index);
        if (along < 0 || along > length + BRIDGE_OVERLAP || across > width) continue;
        add(tx, ty, along <= length / 2 ? RIVAL.bridgeStage : RIVAL.bridgeStage + 1);
      }
  }

  get radius() {
    return RIVAL.radius[this.stage];
  }
  isLand(x: number, y: number) {
    return this.land.has(`${x},${y}`);
  }
  /** Land tiles, nearest the centre first. */
  landTiles() {
    return this.tiles.filter((t) => t.from <= this.stage);
  }
  /** Its land has reached the player's. */
  get bordering() {
    return this.border.length > 0;
  }
  /** Defenders standing ready. */
  get garrison() {
    return Math.max(0, RIVAL.garrison[this.stage] - this.wounded);
  }
  /** Drachmae a second it pays as a tributary, before bonuses. */
  get tribute() {
    return TRIBUTE.received[this.stage];
  }
  /** Share of the way to the next stage. */
  get growth() {
    return this.stage >= LAST_STAGE ? 1 : Math.min(1, this.progress / RIVAL.stageTime);
  }

  /** The shore tile facing the player's island beside the land bridge, where its ships put out from. */
  get harbor(): RivalTile {
    return this.layout().harbor;
  }
  /** The direction the harbor faces: turned off the bridge's axis, always to the same side. */
  private get harborDir(): [number, number] {
    const [ux, uy] = this.towardPlayer;
    const [c, s] = [Math.cos(HARBOR_TURN), Math.sin(HARBOR_TURN)];
    return [ux * c - uy * s, ux * s + uy * c];
  }
  /** Unit vector from this island toward the player's. */
  get towardPlayer(): [number, number] {
    const d = Math.hypot(CENTER - this.x, CENTER - this.y);
    return [(CENTER - this.x) / d, (CENTER - this.y) / d];
  }
  /** Where its ships set off from and come home to, just off the harbor, in tile coordinates. */
  get mooring(): [number, number] {
    const [wx, wy] = this.seaSide(this.harbor);
    return [this.harbor.x + wx, this.harbor.y + wy];
  }

  /** The Agora in the middle, a harbor facing the player and houses and workshops around, more as it grows. */
  buildings(): RivalBuilding[] {
    return this.layout().buildings;
  }

  private layout() {
    const count = this.buildingCount();
    const key = `${this.stage}|${count}`;
    if (this.cache?.key === key) return this.cache;
    const harbor = this.findHarbor();
    const buildings: RivalBuilding[] = [{ type: 'hall', x: this.x, y: this.y, variant: 0 }];
    if (this.stage >= 1) buildings.push({ type: 'harbor', x: harbor.x, y: harbor.y, variant: 1, water: this.seaSide(harbor) });
    const slots = this.tiles.filter((t) => t.from <= this.stage && t.dist <= this.radius - SHORE_GAP && (t.x !== this.x || t.y !== this.y) && t !== harbor);
    slots.slice(0, count).forEach((t, k) => {
      const [type, from] = RIVAL_BUILDINGS[k % RIVAL_BUILDINGS.length];
      buildings.push({ type: from <= this.stage ? type : 'house', x: t.x, y: t.y, variant: this.index * 100 + k });
    });
    this.cache = { key, buildings, harbor };
    return this.cache;
  }

  private buildingCount() {
    const now = RIVAL.buildings[this.stage];
    const next = RIVAL.buildings[Math.min(LAST_STAGE, this.stage + 1)];
    return now + Math.floor(this.growth * (next - now));
  }

  /** The tile of the round island (not the bridge) furthest out in the harbor's direction. */
  private findHarbor() {
    const [hx, hy] = this.harborDir;
    const reach = (t: RivalTile) => (t.x - this.x) * hx + (t.y - this.y) * hy;
    const shore = this.landTiles().filter((t) => t.dist <= this.radius && DIRS4.some(([dx, dy]) => !this.isLand(t.x + dx, t.y + dy)));
    return shore.reduce((best, t) => (reach(t) > reach(best) ? t : best), shore[0] ?? this.tiles[0]);
  }

  /** The water side of a shore tile that best faces the harbor's direction. */
  private seaSide(t: RivalTile): [number, number] {
    const [hx, hy] = this.harborDir;
    const open = DIRS4.filter(([dx, dy]) => !this.isLand(t.x + dx, t.y + dy));
    return open.reduce((best, d) => (d[0] * hx + d[1] * hy > best[0] * hx + best[1] * hy ? d : best), open[0] ?? DIRS4[0]);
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

  load(s: RivalSave) {
    this.stage = Math.max(0, Math.min(LAST_STAGE, s.stage));
    this.progress = s.progress;
    this.tributary = !!s.tributary;
    this.refresh();
  }

  /** Lost defenders are slowly replaced. */
  heal(dt: number) {
    this.wounded = Math.max(0, this.wounded - dt * RIVAL_HEAL);
  }

  private refresh() {
    this.land = new Set(this.landTiles().map((t) => `${t.x},${t.y}`));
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
    const base = hash2(seed, 1, 91) * Math.PI * 2;
    this.list = RIVAL.colors.map((color, i) => {
      const angle = base + (i * Math.PI * 2) / RIVAL.colors.length + (hash2(seed, i, 93) - 0.5) * 0.5;
      const x = Math.round(CENTER + Math.cos(angle) * RIVAL.distance);
      const y = Math.round(CENTER + Math.sin(angle) * RIVAL.distance);
      return new Rival(i, names[i], color, x, y, seed, (tx, ty) => game.inBounds(tx, ty) && game.tiles[tileIndex(tx, ty)].land);
    });
  }

  /** The rival whose land covers a tile, if any. */
  landAt(x: number, y: number): Rival | null {
    return this.list.find((r) => r.isLand(x, y)) ?? null;
  }

  /** Tiles on the player's map covered by rival land. */
  foreignTiles() {
    const out: number[] = [];
    for (const r of this.list) for (const t of r.landTiles()) if (this.game.inBounds(t.x, t.y)) out.push(tileIndex(t.x, t.y));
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
    for (const r of this.list) {
      r.heal(dt);
      if (r.tributary) this.game.res.gold += r.tribute * this.game.bonuses.tributeMult * dt;
      if (!r.grow(dt * rate, this.cap(r))) continue;
      if (r.stage >= RIVAL.bridgeStage) this.onLand();
      if (!this.quiet) this.notify({ type: 'toast', text: `${r.name}, ${r.tributary ? 'your tributary' : 'a rival island'}, has grown into a ${STAGES[r.stage].name}.`, kind: 'info' });
    }
  }

  /** Saves from before the rivals existed: each one starts a stage below where it may grow. */
  load(saved: RivalSave[] | undefined) {
    this.list.forEach((r, i) => r.load(saved?.[i] ?? { stage: this.cap(r) - 1, progress: 0 }));
  }
  toSave(): RivalSave[] {
    return this.list.map((r) => ({ stage: r.stage, progress: r.progress, ...(r.tributary ? { tributary: true } : {}) }));
  }

  /** A free rival strong enough to raid, picked at random with the stronger ones likelier; null if none is. */
  raider(minStage: number): Rival | null {
    const able = this.list.filter((r) => r.stage >= minStage && !r.tributary);
    let roll = Math.random() * able.reduce((n, r) => n + r.stage, 0);
    for (const r of able) if ((roll -= r.stage) < 0) return r;
    return able[0] ?? null;
  }

  /** Raiders coming home with loot speed their island's growth; raiders lost slow it. */
  afterRaid(r: Rival, plunder: number, losses: number) {
    r.addGrowth(plunder * RIVAL.lootGain - losses * RIVAL.defeatLoss);
  }
}
