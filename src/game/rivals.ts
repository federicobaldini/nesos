// Rival islands: small islands out at sea that grow stage by stage on their own and send raiders against the player.
import { RIVAL, RIVAL_BUILDINGS, STAGES, type BuildingId } from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import { CENTER, fbm, hash2 } from './island';
import type { GameEvent } from './types';

/** Tiles from a rival's centre to the edge of the square where its land can rise. */
const REACH = 7;
const LAST_STAGE = STAGES.length - 1;
/** A rival held back by its cap still grows this far toward its next stage, so its town keeps filling in. */
const CAPPED_PROGRESS = 0.8;
/** Buildings stand at least this far inside the shore, in tiles. */
const SHORE_GAP = 0.5;

export interface RivalTile {
  x: number;
  y: number;
  /** Noise-perturbed distance from the rival's centre: the tile is land once the rival's radius reaches it. */
  dist: number;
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
}

export class Rival {
  stage = 0;
  /** Seconds grown toward the next stage. */
  progress = 0;
  /** Every tile that can become land, nearest the centre first. */
  readonly tiles: RivalTile[] = [];
  private land = new Set<string>();
  private cache: { key: string; buildings: RivalBuilding[]; harbor: RivalTile } | null = null;

  constructor(
    readonly index: number,
    readonly name: string,
    readonly color: string,
    /** Centre tile, outside the player's map. */
    readonly x: number,
    readonly y: number,
    seed: number,
  ) {
    for (let dy = -REACH; dy <= REACH; dy++)
      for (let dx = -REACH; dx <= REACH; dx++) {
        const [tx, ty] = [x + dx, y + dy];
        const dist = Math.hypot(dx, dy) * (0.75 + 0.5 * fbm(tx / 2.5, ty / 2.5, seed + 900 + index * 31));
        this.tiles.push({ x: tx, y: ty, dist, rnd: hash2(tx, ty, seed + 950 + index) });
      }
    this.tiles.sort((a, b) => a.dist - b.dist);
    this.refresh();
  }

  get radius() {
    return RIVAL.radius[this.stage];
  }
  isLand(x: number, y: number) {
    return this.land.has(`${x},${y}`);
  }
  /** Land tiles, nearest the centre first. */
  landTiles() {
    return this.tiles.filter((t) => t.dist <= this.radius);
  }
  /** Share of the way to the next stage. */
  get growth() {
    return this.stage >= LAST_STAGE ? 1 : Math.min(1, this.progress / RIVAL.stageTime);
  }

  /** The shore tile nearest the player's island, where its ships put out from. */
  get harbor(): RivalTile {
    return this.layout().harbor;
  }
  /** Unit vector from this island toward the player's. */
  get towardPlayer(): [number, number] {
    const d = Math.hypot(CENTER - this.x, CENTER - this.y);
    return [(CENTER - this.x) / d, (CENTER - this.y) / d];
  }
  /** Where its ships set off from and come home to, just off the harbor, in tile coordinates. */
  get mooring(): [number, number] {
    const [ux, uy] = this.towardPlayer;
    return [this.harbor.x + ux, this.harbor.y + uy];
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
    const slots = this.tiles.filter((t) => t.dist <= this.radius - SHORE_GAP && (t.x !== this.x || t.y !== this.y) && t !== harbor);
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

  private findHarbor() {
    const [ux, uy] = this.towardPlayer;
    return this.landTiles().reduce((best, t) => ((t.x - this.x) * ux + (t.y - this.y) * uy > (best.x - this.x) * ux + (best.y - this.y) * uy ? t : best));
  }

  /** The side of a shore tile facing the player's island. */
  private seaSide(t: RivalTile): [number, number] {
    const [ux, uy] = this.towardPlayer;
    return Math.abs(ux) > Math.abs(uy) ? [Math.sign(ux), 0] : [0, Math.sign(uy)];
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
    this.refresh();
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
  ) {
    const seed = game.seed;
    const names = [...RIVAL.names].sort((a, b) => hash2(a.length, a.charCodeAt(0), seed) - hash2(b.length, b.charCodeAt(0), seed));
    const base = hash2(seed, 1, 91) * Math.PI * 2;
    this.list = RIVAL.colors.map((color, i) => {
      const angle = base + (i * Math.PI * 2) / RIVAL.colors.length + (hash2(seed, i, 93) - 0.5) * 0.5;
      const x = Math.round(CENTER + Math.cos(angle) * RIVAL.distance);
      const y = Math.round(CENTER + Math.sin(angle) * RIVAL.distance);
      return new Rival(i, names[i], color, x, y, seed);
    });
  }

  /** Highest stage each rival may reach while the player is at their current stage. */
  private cap(r: Rival) {
    return Math.max(0, Math.min(LAST_STAGE, this.game.stage + difficulty.spec.lead + RIVAL.offsets[r.index]));
  }

  tick(dt: number) {
    const rate = difficulty.spec.growth * this.game.bonuses.rivalGrowthMult;
    for (const r of this.list) {
      if (!r.grow(dt * rate, this.cap(r)) || this.quiet) continue;
      this.notify({ type: 'toast', text: `${r.name}, a rival island, has grown into a ${STAGES[r.stage].name}.`, kind: 'info' });
    }
  }

  /** Saves from before the rivals existed: each one starts a stage below where it may grow. */
  load(saved: RivalSave[] | undefined) {
    this.list.forEach((r, i) => r.load(saved?.[i] ?? { stage: this.cap(r) - 1, progress: 0 }));
  }
  toSave(): RivalSave[] {
    return this.list.map((r) => ({ stage: r.stage, progress: r.progress }));
  }

  /** A rival strong enough to raid, picked at random with the stronger ones likelier; null if none is. */
  raider(minStage: number): Rival | null {
    const able = this.list.filter((r) => r.stage >= minStage);
    let roll = Math.random() * able.reduce((n, r) => n + r.stage, 0);
    for (const r of able) if ((roll -= r.stage) < 0) return r;
    return able[0] ?? null;
  }

  /** Raiders coming home with loot speed their island's growth; raiders lost slow it. */
  afterRaid(r: Rival, plunder: number, losses: number) {
    r.addGrowth(plunder * RIVAL.lootGain - losses * RIVAL.defeatLoss);
  }
}
