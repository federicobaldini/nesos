// A rival island: out at sea, its town grows by the player's rules (RivalTown, run by a RivalGovernor) until its land
// meets the player's; buildings the player burns leave ruins for a while.
import { BUILDINGS, CLEAR_NODE_YIELD, EXPEDITION, NODES, RESOURCES, STAGES, type Cost, type NodeType } from './defs';
import { CENTER, SIZE, generateIsland } from './island';
import { RivalGovernor } from './rivalAI';
import { RivalTown, type TownGround, type TownSave } from './rivalTown';
import { barracksMen, costOf } from './town';
import { DIRS4, costEntries, tileIndex, type Building } from './types';

/** The harbor faces this far round from the player's island (radians), clear of the land that grows toward it. */
const HARBOR_TURN = 0.9;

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
  /** Noise-perturbed distance from the rival's centre, as on the player's island. */
  dist: number;
  /** Stage from which the tile is land. */
  from: number;
  node: NodeType | null;
  rnd: number;
}

export interface RivalSave {
  /** Conquered and annexed by the player: its land, roads and buildings are the player's (and in the save as theirs). */
  annexed?: boolean;
  /** Older saves: conquered when that made it pay tribute; it is annexed on loading. */
  tributary?: boolean;
  /** Burned buildings: tile index and seconds the ruins stand. */
  ruins?: [number, number][];
  /** Its town; saves from before the rivals had one start them afresh. */
  town?: TownSave;
}

/** What the island around a rival tells it: where there is land, and which water is open sea. */
export interface RivalWorld {
  isGround(x: number, y: number): boolean;
  touchesSea(x: number, y: number): boolean;
}

export class Rival {
  /** Conquered by the player: its land, roads and buildings are now part of the player's island. */
  annexed = false;
  /** Hoplites away raiding the player's island. */
  away = 0;
  /** Ruins of buildings burned by the player's hoplites, by tile index, and the seconds they still stand. */
  readonly ruins = new Map<number, number>();
  /** Where its land meets the player's, once it does. */
  border: BorderEdge[] = [];
  /** Every tile that can become land, nearest the centre first. */
  readonly tiles: RivalTile[];
  readonly town: RivalTown;
  readonly governor: RivalGovernor;
  private byIndex = new Map<number, RivalTile>();
  private land = new Set<number>();
  /** Part of a citizen lost in battle, not yet a whole one. */
  private wounds = 0;
  private nodeCache: { stage: number; tiles: RivalTile[] } | null = null;
  private waterCache = { revision: -1, dirs: new Map<number, [number, number] | null>() };

  constructor(
    readonly index: number,
    readonly name: string,
    readonly color: string,
    /** Centre tile, and the world seed its island is generated from. */
    readonly x: number,
    readonly y: number,
    seed: number,
    world: RivalWorld,
    /** Share of their usual output its buildings make. */
    output: () => number,
  ) {
    for (const t of generateIsland(seed, index + 1)) {
      if (!t.land) continue;
      const from = STAGES.findIndex((s) => t.dist <= s.radius);
      if (from >= 0) this.byIndex.set(tileIndex(t.x, t.y), { x: t.x, y: t.y, dist: t.dist, from, node: t.node, rnd: t.rnd });
    }
    this.tiles = [...this.byIndex.values()].sort((a, b) => a.dist - b.dist);
    const ground: TownGround = {
      isLand: (x, y) => this.isLand(x, y),
      nodeAt: (x, y) => (this.isLand(x, y) ? (this.byIndex.get(tileIndex(x, y))?.node ?? null) : null),
      isGround: world.isGround,
      touchesSea: world.touchesSea,
    };
    this.town = new RivalTown(ground, output);
    this.governor = new RivalGovernor(this);
    this.refresh();
  }

  get stage() {
    return this.town.stage;
  }
  /** Bumped whenever its land, buildings or roads change. */
  get revision() {
    return this.town.revision;
  }
  isLand(x: number, y: number) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE && this.land.has(tileIndex(x, y));
  }
  /** Land tiles, nearest the centre first: none once annexed, when they are the player's. */
  landTiles() {
    return this.annexed ? [] : this.tiles.filter((t) => t.from <= this.stage);
  }
  /** Its land has reached the player's. */
  get bordering() {
    return this.border.length > 0;
  }
  /** Hoplites at home in its barracks. */
  get garrison() {
    return Math.max(0, barracksMen(this.town).count - this.away);
  }
  /** Fighting strength of one of its hoplites, by the player's rules: technologies, and bread. */
  get strength() {
    return barracksMen(this.town).strength || this.town.bonuses.soldierStrength;
  }
  /** Citizens fallen in battle: its town loses them. */
  lose(men: number) {
    this.wounds += men;
    const whole = Math.floor(this.wounds);
    this.wounds -= whole;
    this.town.pop = Math.max(0, this.town.pop - whole);
  }

  /** Unit vector from this island toward the player's. */
  get towardPlayer(): [number, number] {
    const d = Math.hypot(CENTER - this.x, CENTER - this.y);
    return [(CENTER - this.x) / d, (CENTER - this.y) / d];
  }
  /** Where its ships put out from: its harbor, or before it has one the shore facing the player's island, off to one side. */
  get harbor(): { x: number; y: number } {
    return this.town.buildings.find((b) => b.type === 'harbor') ?? this.findShore();
  }
  /** Where its ships set off from and come home to, just off the harbor, in tile coordinates. */
  get mooring(): [number, number] {
    const h = this.harbor;
    const [wx, wy] = this.seaSide(h) ?? this.towardPlayer;
    return [h.x + wx, h.y + wy];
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

  buildings(): readonly Building[] {
    return this.town.buildings;
  }
  /** Tile indices of its roads. */
  roads(): ReadonlySet<number> {
    return this.town.network.tiles;
  }
  isRoad(x: number, y: number) {
    return this.town.isRoad(x, y);
  }
  /** Trees, rocks, bushes and copper on its land. */
  nodes(): RivalTile[] {
    if (this.nodeCache?.stage !== this.stage) this.nodeCache = { stage: this.stage, tiles: this.landTiles().filter((t) => t.node) };
    return this.nodeCache.tiles;
  }
  /** Which way a building on the shore faces the sea, for drawing its boats and piers. */
  waterOf(b: Building): [number, number] | null {
    if (BUILDINGS[b.type].placement !== 'coast') return null;
    const cache = this.waterCache;
    if (cache.revision !== this.revision) [cache.revision, cache.dirs] = [this.revision, new Map()];
    if (!cache.dirs.has(b.id)) cache.dirs.set(b.id, this.seaSide(b));
    return cache.dirs.get(b.id)!;
  }

  /** The water side of a shore tile that best faces the harbor's direction. */
  private seaSide(t: { x: number; y: number }): [number, number] | null {
    const [hx, hy] = this.harborDir;
    const open = DIRS4.filter(([dx, dy]) => !this.isLand(t.x + dx, t.y + dy));
    return open.reduce<[number, number] | null>((best, d) => (!best || d[0] * hx + d[1] * hy > best[0] * hx + best[1] * hy ? d : best), null);
  }
  /** The tile of the island's shore furthest out in the harbor's direction. */
  private findShore() {
    const [hx, hy] = this.harborDir;
    const reach = (t: RivalTile) => (t.x - this.x) * hx + (t.y - this.y) * hy;
    const land = this.landTiles();
    const shore = land.filter((t) => !t.node && this.town.isCoast(t.x, t.y));
    return shore.reduce((best, t) => (reach(t) > reach(best) ? t : best), shore[0] ?? land[0] ?? this.tiles[0]);
  }

  /** Clears a tree or rock for a road, as the player's demolish tool does, gathering what it gives. */
  clearNode(x: number, y: number) {
    const t = this.byIndex.get(tileIndex(x, y));
    if (!t?.node) return;
    this.town.res[NODES[t.node].gives] += CLEAR_NODE_YIELD;
    t.node = null;
    this.nodeCache = null;
    this.town.revision++;
  }

  /** The player's hoplites set a building alight: its ruins stand a while before the tile can be built on again. */
  burn(b: Building) {
    this.town.remove(b);
    this.ruins.set(tileIndex(b.x, b.y), EXPEDITION.ruinTime);
  }
  /** Hands over a share of every stored good to the player's raiders. */
  plunder(share: number): Cost {
    const loot: Cost = {};
    for (const [r, v] of costEntries(this.town.res)) {
      if (RESOURCES[r].intangible) continue;
      const take = Math.floor(v * share);
      if (take <= 0) continue;
      this.town.res[r] -= take;
      loot[r] = take;
    }
    return loot;
  }
  /** Its raiders are back: those who fell are lost to the town, and what they carried off is its own. */
  raidReturned(loot: Cost, fallen: number) {
    this.away = 0;
    this.lose(fallen);
    for (const [r, v] of costEntries(loot)) this.town.res[r] += v;
  }

  /** Runs its town and its governor; returns true when it grew a stage and its land changed. */
  tick(dt: number, cap: number) {
    for (const [tile, left] of this.ruins) {
      if (left <= dt) this.ruins.delete(tile);
      else this.ruins.set(tile, left - dt);
    }
    this.town.step(dt);
    if (!this.governor.tick(dt, cap)) return false;
    this.refresh();
    return true;
  }

  /** As on the player's island, a shore building that new land left inland is packed up with a full refund. */
  refundStranded() {
    for (const b of [...this.town.buildings]) {
      const def = BUILDINGS[b.type];
      if (def.placement !== 'coast' || (this.town.isCoast(b.x, b.y) && (!def.openSea || this.town.touchesSea(b.x, b.y)))) continue;
      this.town.remove(b);
      for (const [r, v] of costEntries(costOf(this.town, b.type))) this.town.res[r] += v;
    }
  }

  /** The player takes it over: it stops growing and its land is no longer its own. */
  annex() {
    this.annexed = true;
    this.border = [];
    this.refresh();
  }

  load(s: RivalSave | undefined) {
    this.annexed = !!s?.annexed;
    this.ruins.clear();
    for (const [tile, left] of s?.ruins ?? []) this.ruins.set(tile, left);
    if (s?.town) this.town.load(s.town);
    else this.town.found(this.x, this.y);
    this.refresh();
  }
  toSave(): RivalSave {
    return {
      ...(this.annexed ? { annexed: true } : {}),
      ...(this.ruins.size ? { ruins: [...this.ruins] } : {}),
      town: this.town.toSave(),
    };
  }

  private refresh() {
    this.land = new Set(this.landTiles().map((t) => tileIndex(t.x, t.y)));
    this.town.network.invalidate();
  }
}
