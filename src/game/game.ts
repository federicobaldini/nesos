// The game state and the player's actions: building, roads, demolishing, research, island stages and saving.
// The island's shape lives in IslandMap, the roads in RoadNetwork and each step's economy in simulation.ts.
import {
  BUILDINGS,
  CLEAR_NODE_YIELD,
  COST_GROWTH,
  DEMOLISH_COST,
  EDIBLES,
  HALL_POP,
  HAUL_MAX_LOSS,
  NODES,
  RAID,
  ROAD_COST,
  STAGES,
  TECHS,
  TRANSPORT_TIERS,
  TRIBUTE,
  type BuildingId,
  type Cost,
  type NodeType,
  type ResourceId,
} from './defs';
import { annex, annexLand } from './annex';
import { CENTER, generateIsland, type Tile } from './island';
import { IslandMap } from './islandMap';
import { Expeditions } from './expeditions';
import { Raids } from './raids';
import { Rivals, type Rival } from './rivals';
import { RoadNetwork } from './roads';
import { simulate } from './simulation';
import { TechBonuses } from './techBonuses';
import { Trade } from './trade';
import { costEntries, tileCoords, tileIndex, zeroRes, type Building, type GameEvent, type SaveData, type ToastKind } from './types';

/** Resources a new island starts with. */
const START_RES: Cost = { wood: 5, stone: 6, fish: 15 };
const START_POP = 2;

export class Game {
  readonly seed: number;
  readonly tiles: Tile[];
  stage = 0;
  res = zeroRes();
  pop = START_POP;
  /** Researched technology ids. */
  techs = new Set<string>();
  readonly bonuses = new TechBonuses(this.techs);
  buildings: Building[] = [];
  /** Smoothed net change per second, for the HUD. */
  rates = zeroRes();
  workersFree = 0;
  /** Share of the food the population needed that it got (0-1). */
  fed = 1;
  /** Bumped whenever tiles, roads or buildings change, so views can cache what they drew from the map. */
  mapRevision = 0;

  readonly map: IslandMap;
  readonly network: RoadNetwork;
  readonly raids = new Raids(this, (e) => this.emit(e));
  /** Trade routes and the standing order for each good. */
  readonly trade = new Trade(this, (e) => this.emit(e));
  /** The player's own attacks on the rival islands. */
  readonly expeditions = new Expeditions(this, (e) => this.emit(e));
  /** The rival islands out at sea, where the raiders come from. */
  readonly rivals: Rivals;
  /** A rival that took the agora: the player pays it drachmae until the time is up or they beat it. */
  tribute: { rival: number; left: number } | null = null;
  /** Tiles whose tree/rock was cleared with the demolish tool. */
  private cleared = new Set<number>();
  private nextId = 1;
  private listeners: ((e: GameEvent) => void)[] = [];

  constructor(save?: SaveData) {
    this.seed = save?.seed ?? Math.floor(Math.random() * 1e9);
    this.tiles = generateIsland(this.seed);
    this.map = new IslandMap(this.tiles, () => this.stage);
    this.network = new RoadNetwork(this);
    this.rivals = new Rivals(this, (e) => this.emit(e), () => this.landChanged());
    if (save) this.load(save);
    else {
      Object.assign(this.res, START_RES);
      this.map.refresh();
      this.addBuilding('hall', CENTER, CENTER);
    }
    this.rivals.refreshBorders(false);
  }

  private load(save: SaveData) {
    this.stage = Math.min(save.stage, STAGES.length - 1);
    Object.assign(this.res, save.res);
    this.trade.load(save.trade, save.sell);
    this.pop = save.pop;
    for (const id of save.techs ?? []) this.techs.add(id);
    for (const i of save.inlets ?? []) this.map.inlets.add(i);
    this.raids.load(save.raid);
    const tributaries = this.rivals.load(save.rivals);
    for (const r of this.rivals.list) if (r.annexed) annexLand(this, r);
    this.tribute = save.tribute ?? null;
    this.expeditions.load(save.expedition);
    this.map.setForeign(this.rivals.foreignTiles());
    this.map.refresh();
    for (const b of save.buildings) this.addBuilding(b.type, b.x, b.y, b);
    for (const i of save.roads ?? []) this.network.add(i);
    for (const r of tributaries) annex(this, r);
    for (const i of save.cleared ?? []) {
      this.cleared.add(i);
      this.tiles[i].node = null;
    }
    // nodes added to the island generator after this save was made never sit under buildings or roads
    for (const b of this.buildings) this.tiles[tileIndex(b.x, b.y)].node = null;
    for (const i of this.roads) this.tiles[i].node = null;
    // saves from before lakes were told apart may have harbors facing one
    this.openSeaChannels();
    // saves from before the rival islands grew to meet it may have buildings and roads on what is now a rival's side of the border
    this.refundStranded();
    for (const i of this.roads) if (!this.isActive(...tileCoords(i))) this.network.remove(i);
  }

  toSave(): SaveData {
    return {
      version: 6,
      seed: this.seed,
      stage: this.stage,
      res: { ...this.res },
      trade: this.trade.toSave(),
      pop: this.pop,
      techs: [...this.techs],
      buildings: this.buildings.map((b) => ({ type: b.type, x: b.x, y: b.y, ...(b.paused ? { paused: true } : {}), ...(b.annexed ? { annexed: true } : {}) })),
      roads: [...this.roads],
      cleared: [...this.cleared],
      inlets: [...this.map.inlets],
      raid: this.raids.toSave(),
      rivals: this.rivals.toSave(),
      ...(this.tribute ? { tribute: { ...this.tribute } } : {}),
      ...(this.expeditions.current ? { expedition: this.expeditions.toSave() } : {}),
      savedAt: Date.now(),
    };
  }

  tick(dt: number) {
    simulate(this, dt);
    this.rivals.tick(dt);
    this.raids.tick(dt);
    this.expeditions.tick(dt);
    this.payTribute(dt);
  }

  private payTribute(dt: number) {
    const t = this.tribute;
    if (!t) return;
    const rival = this.rivals.list[t.rival];
    const pay = Math.min(this.res.gold, TRIBUTE.paid[this.stage] * dt);
    this.res.gold -= pay;
    t.left -= dt;
    if (t.left <= 0) this.endTribute(`Your tribute to ${rival.name} is paid off.`);
  }

  /** The player no longer pays tribute. */
  endTribute(text: string) {
    if (!this.tribute) return;
    this.tribute = null;
    this.toast(text, 'good');
  }
  /** Time away from the game: the economy runs on and the rivals grow, but no raiders come while nobody can watch the coast. */
  catchUp(seconds: number) {
    this.rivals.quiet = true;
    for (let s = 0; s < seconds; s++) {
      simulate(this, 1);
      this.rivals.tick(1);
    }
    this.rivals.quiet = false;
  }

  // ---------- events ----------
  on(fn: (e: GameEvent) => void) {
    this.listeners.push(fn);
  }
  private emit(e: GameEvent) {
    for (const fn of this.listeners) fn(e);
  }
  private toast(text: string, kind: ToastKind = 'info') {
    this.emit({ type: 'toast', text, kind });
  }

  // ---------- map queries (see IslandMap) ----------
  inBounds(x: number, y: number) {
    return this.map.inBounds(x, y);
  }
  tileAt(x: number, y: number) {
    return this.map.tileAt(x, y);
  }
  activeFor(stage: number, x: number, y: number) {
    return this.map.activeFor(stage, x, y);
  }
  isActive(x: number, y: number) {
    return this.map.isActive(x, y);
  }
  isCoast(x: number, y: number) {
    return this.map.isCoast(x, y);
  }
  touchesSea(x: number, y: number) {
    return this.map.touchesSea(x, y);
  }
  waterDir(x: number, y: number) {
    return this.map.waterDir(x, y);
  }
  adjacentNodes(x: number, y: number, type: NodeType) {
    return this.map.adjacentNodes(x, y, type);
  }
  buildingAt(x: number, y: number) {
    return this.buildings.find((b) => b.x === x && b.y === y);
  }
  count(type: BuildingId) {
    return this.buildings.filter((b) => b.type === type).length;
  }

  // ---------- roads and hauling (see RoadNetwork) ----------
  /** Tile indices covered by road. */
  get roads(): ReadonlySet<number> {
    return this.network.tiles;
  }
  isRoad(x: number, y: number) {
    return this.network.isRoad(x, y);
  }
  isConnectedRoad(x: number, y: number) {
    return this.network.isConnected(x, y);
  }
  isLinked(b: { x: number; y: number; type?: BuildingId }) {
    return this.network.isLinked(b);
  }
  isDepot(b: Building) {
    return this.network.isDepot(b);
  }
  haulPath(b: Building) {
    return this.network.haulPath(b);
  }
  roadPath(a: Building, b: Building) {
    return this.network.roadPath(a, b);
  }
  depotDistAt(i: number) {
    return this.network.depotDistAt(i);
  }
  /** Share of output lost on the way to the depot. */
  haulLoss(b: Building) {
    if (b.haul < 0) return 0;
    const extra = Math.max(0, b.haul - this.bonuses.haulFreeTiles);
    return Math.min(HAUL_MAX_LOSS, extra * TRANSPORT_TIERS[this.bonuses.transportTier].lossPerTile);
  }

  // ---------- costs ----------
  /** Price of the next building of a type: dearer with each one the player built (not those taken with an island). */
  costOf(type: BuildingId, countOffset = 0): Cost {
    const own = this.buildings.filter((b) => b.type === type && !b.annexed).length;
    const n = Math.max(0, own + countOffset);
    const k = COST_GROWTH ** n * this.bonuses.buildCostMult;
    const out: Cost = {};
    for (const [r, v] of costEntries(BUILDINGS[type].cost)) out[r] = Math.ceil(v * k);
    return out;
  }
  /** All edible goods together. */
  foodStock() {
    return EDIBLES.reduce((n, r) => n + this.res[r], 0);
  }
  canAfford(c: Cost) {
    return costEntries(c).every(([r, v]) => this.res[r] >= v);
  }
  pay(c: Cost) {
    for (const [r, v] of costEntries(c)) this.res[r] -= v;
  }
  private refund(c: Cost, share = 1) {
    for (const [r, v] of costEntries(c)) this.res[r] += share === 1 ? v : Math.floor(v * share);
  }

  // ---------- building ----------
  placementError(type: BuildingId, x: number, y: number): string | null {
    const def = BUILDINGS[type];
    if (this.stage < def.stage) return 'Locked';
    if (!this.isActive(x, y)) return 'Not on the island';
    if (this.tileAt(x, y)!.node || this.buildingAt(x, y) || this.isRoad(x, y)) return 'Tile is occupied';
    if (def.placement === 'grass' && this.isCoast(x, y)) return 'Needs grass, not sand';
    if (def.placement === 'coast' && !this.isCoast(x, y)) return 'Must be built on the coast';
    if (def.openSea && !this.touchesSea(x, y)) return 'Must face the open sea, not a lake';
    if (def.needsAdjacent && this.adjacentNodes(x, y, def.needsAdjacent) === 0) return `Needs ${NODES[def.needsAdjacent].plural} nearby`;
    if (def.maxCount && this.count(type) >= def.maxCount) return 'You can only build one';
    if (!this.canAfford(this.costOf(type))) return 'Not enough resources';
    return null;
  }

  place(type: BuildingId, x: number, y: number): boolean {
    const err = this.placementError(type, x, y);
    if (err) {
      this.toast(err, 'error');
      return false;
    }
    this.pay(this.costOf(type));
    this.addBuilding(type, x, y);
    if (!BUILDINGS[type].decor && !this.isLinked({ x, y })) this.toast('Connect it to the Agora with a road (R) so it can work.');
    if (type === 'harbor' && this.count('harbor') === 1)
      this.toast('Your harbor trades for you: open the Trade panel at the top to choose what to sell or buy, and with whom.');
    return true;
  }

  addBuilding(type: BuildingId, x: number, y: number, opts: { paused?: boolean; annexed?: boolean } = {}) {
    const building: Building = { id: this.nextId++, type, x, y, status: 'ok', eff: 0, paused: !!opts.paused, assigned: 0, haul: -1 };
    if (opts.annexed) building.annexed = true;
    this.buildings.push(building);
    this.mapRevision++;
  }

  canPause(b: Building) {
    return BUILDINGS[b.type].workers > 0;
  }
  /** Pause or resume a building that has workers. Returns false if it cannot be paused. */
  togglePause(b: Building) {
    if (!this.canPause(b)) return false;
    b.paused = !b.paused;
    return true;
  }

  demolish(b: Building): boolean {
    if (b.type === 'hall' || !this.payDemolish(DEMOLISH_COST.building)) return false;
    this.removeBuilding(b);
    // refund half of what the last one of this type cost
    this.refund(this.costOf(b.type), 0.5);
    return true;
  }

  removeBuilding(b: Building) {
    this.buildings = this.buildings.filter((o) => o !== b);
    this.mapRevision++;
  }

  private payDemolish(gold: number) {
    if (this.res.gold < gold) {
      this.toast(`Demolishing costs ${gold} drachmae`, 'error');
      return false;
    }
    this.res.gold -= gold;
    return true;
  }

  // ---------- roads and clearing ----------
  roadError(x: number, y: number): string | null {
    if (!this.isActive(x, y)) return 'Not on the island';
    if (this.isRoad(x, y)) return 'Already a road';
    if (this.tileAt(x, y)!.node || this.buildingAt(x, y)) return 'Tile is occupied';
    if (!this.canAfford(ROAD_COST)) return 'Not enough stone';
    return null;
  }

  placeRoad(x: number, y: number, quiet = false): boolean {
    const err = this.roadError(x, y);
    if (err) {
      if (!quiet) this.toast(err, 'error');
      return false;
    }
    this.pay(ROAD_COST);
    this.network.add(tileIndex(x, y));
    this.mapRevision++;
    return true;
  }

  /** Demolish tool: removes a road, a building (not the Agora) or a tree/rock (giving a few resources). */
  clearTile(x: number, y: number): 'road' | 'building' | 'node' | null {
    const t = this.tileAt(x, y);
    if (t?.node && this.isActive(x, y)) {
      this.res[NODES[t.node].gives] += CLEAR_NODE_YIELD;
      t.node = null;
      this.cleared.add(tileIndex(x, y));
      this.mapRevision++;
      return 'node';
    }
    if (this.isRoad(x, y)) {
      if (!this.payDemolish(DEMOLISH_COST.road)) return null;
      this.network.remove(tileIndex(x, y));
      this.mapRevision++;
      return 'road';
    }
    const b = this.buildingAt(x, y);
    if (b && b.type !== 'hall') return this.demolish(b) ? 'building' : null;
    return null;
  }

  /** Click on a tree, rock or bush to gather from it by hand. */
  gather(x: number, y: number): { res: ResourceId; amount: number } | null {
    const t = this.tileAt(x, y);
    if (!t?.node || !this.isActive(x, y)) return null;
    const res = NODES[t.node].gives;
    const amount = this.bonuses.clickPower;
    this.res[res] += amount;
    return { res, amount };
  }

  // ---------- technologies ----------
  techState(id: string): 'done' | 'available' | 'locked' {
    if (this.techs.has(id)) return 'done';
    const tech = TECHS.find((t) => t.id === id)!;
    if (this.stage < tech.stage || !tech.requires.every((r) => this.techs.has(r))) return 'locked';
    return 'available';
  }

  research(id: string): boolean {
    const tech = TECHS.find((t) => t.id === id);
    if (!tech || this.techState(id) !== 'available' || !this.canAfford(tech.cost)) return false;
    this.pay(tech.cost);
    this.techs.add(id);
    this.toast(`Discovered: ${tech.name}. ${tech.desc}`, 'good');
    return true;
  }

  popCap() {
    let cap = HALL_POP[this.stage];
    for (const b of this.buildings) if (b.status !== 'noRoad' && BUILDINGS[b.type].popCap) cap += BUILDINGS[b.type].popCap! + this.bonuses.housingBonus;
    return cap;
  }

  // ---------- island stages ----------
  upgradeStage() {
    const c = STAGES[this.stage].cost;
    if (!c || !this.canAfford(c)) return;
    this.pay(c);
    // remember which way each coastal building faces the sea, before new land rises
    const seaward = this.map.seawardDirs(this.buildings.filter((b) => BUILDINGS[b.type].placement === 'coast'));
    const from = this.stage;
    this.stage++;
    this.map.digStraightChannels(seaward);
    // harbors whose channel ran into a new lake get it dug on through to the open sea
    this.openSeaChannels();
    this.rivals.refreshBorders();
    this.mapRevision++;
    this.emit({ type: 'stage', from, to: this.stage });
    this.refundStranded();
  }

  /** A rival island grew or was annexed: the sea and the coast change around it, and borders may have formed. */
  landChanged() {
    this.map.setForeign(this.rivals.foreignTiles());
    this.map.refresh();
    this.openSeaChannels();
    this.network.invalidate();
    this.rivals.refreshBorders();
    this.mapRevision++;
    this.refundStranded();
  }

  /**
   * Hoplites on duty in the barracks, less those away on an expedition, the strength of each
   * (those short of bread fight weaker), and the places the barracks have for them.
   */
  hoplites() {
    let count = 0;
    let power = 0;
    let places = 0;
    for (const b of this.buildings) {
      if (b.type !== 'barracks') continue;
      places += BUILDINGS.barracks.workers;
      if (!b.assigned) continue;
      count += b.assigned;
      power += b.assigned * (b.status === 'noInput' ? RAID.hungryStrength : 1);
    }
    const strength = count ? (power / count) * this.bonuses.soldierStrength : 0;
    return { count: Math.max(0, count - this.expeditions.away), strength, places };
  }

  /** Land of the player's island or of a rival. */
  isGround(x: number, y: number) {
    return this.isActive(x, y) || !!this.rivals.landAt(x, y);
  }

  private openSeaChannels() {
    const spots = this.buildings.filter((b) => BUILDINGS[b.type].openSea);
    const blocked = (x: number, y: number) => !!this.buildingAt(x, y) || this.isRoad(x, y);
    if (this.map.openChannels(spots, blocked)) this.network.invalidate();
  }

  /** Takes over a rival island the player conquered. */
  annex(r: Rival) {
    annex(this, r);
  }

  /** Safety net: a coastal building that ended up inland, or any building off the island, is packed up with a full refund. */
  private refundStranded() {
    const stranded = this.buildings.filter((b) => {
      const def = BUILDINGS[b.type];
      if (!this.isActive(b.x, b.y)) return b.type !== 'hall';
      return def.placement === 'coast' && (!this.isCoast(b.x, b.y) || (def.openSea && !this.touchesSea(b.x, b.y)));
    });
    for (const b of stranded) {
      this.removeBuilding(b);
      this.refund(this.costOf(b.type));
    }
    if (stranded.length) this.toast(`${stranded.length} building(s) ended up inland or off your land and were refunded. Rebuild them on your coast!`);
  }
}
