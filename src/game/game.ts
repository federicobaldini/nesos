// The game state and the player's actions: building, roads, demolishing, research, island stages and saving.
// The island's shape lives in IslandMap, the roads in RoadNetwork and each step's economy in simulation.ts.
import { BUILDINGS, CATCH_UP_STEP, CLEAR_NODE_YIELD, DEFAULT_MODE, DEMOLISH_COST, GAME_MODES, NODES, OLD_SAVE_MODE, START_POP, START_RES, TECHS, TRIBUTE, type GameModeId, type BuildingId, type Cost, type NodeType, type ResourceId } from './defs';
import { annex } from './annex';
import { Hands } from './handwork';
import { Happiness } from './happiness';
import { Boons } from './boons';
import { BuildingIndex } from './buildingIndex';
import { loadGame, saveGame } from './gameSave';
import { CENTER, generateIsland, type Tile } from './island';
import { IslandMap } from './islandMap';
import { growLand, landRadius, openSeaChannels, refundStranded } from './landGrowth';
import { Expeditions } from './expeditions';
import { Raids } from './raids';
import { Rivals } from './rivalRoster';
import type { Rival } from './rivals';
import { RoadNetwork } from './roads';
import { simulate } from './simulation';
import { TechBonuses } from './techBonuses';
import { Trade } from './trade';
import { BuildUndo } from './undo';
import * as rules from './town';
import type { Town } from './town';
import { costEntries, tileIndex, zeroRes, type Building, type GameEvent, type SaveData, type ToastKind } from './types';

const rivalCount = (mode: GameModeId) => GAME_MODES.find((m) => m.id === mode)!.rivals;

export class Game implements Town {
  readonly seed: number;
  /** How many rival islands share the sea. */
  mode: GameModeId;
  readonly tiles: Tile[];
  stage = 0;
  res = zeroRes();
  pop = START_POP;
  /** Researched technology ids. */
  techs = new Set<string>();
  readonly bonuses = new TechBonuses(this.techs);
  /** Boons granted by the gods for offerings at the Sanctuary. */
  readonly boons = new Boons(this, (e) => this.emit(e));
  buildings: Building[] = [];
  private readonly index = new BuildingIndex();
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
  readonly happiness = new Happiness(this);
  /** Gathering and working buildings by clicking on them. */
  readonly hands = new Hands(this);
  readonly undo = new BuildUndo(this);
  /** The player's own attacks on the rival islands. */
  readonly expeditions = new Expeditions(this, (e) => this.emit(e));
  /** The rival islands out at sea, where the raiders come from. */
  readonly rivals: Rivals;
  /** A rival that took the agora: the player pays it drachmae until the time is up or they beat it. */
  tribute: { rival: number; left: number } | null = null;
  /** Tiles whose tree/rock was cleared with the demolish tool. */
  readonly cleared = new Set<number>();
  private nextId = 1;
  private listeners: ((e: GameEvent) => void)[] = [];

  constructor(save?: SaveData, mode: GameModeId = DEFAULT_MODE) {
    this.seed = save?.seed ?? Math.floor(Math.random() * 1e9);
    this.mode = save ? (save.mode ?? OLD_SAVE_MODE) : mode;
    this.tiles = generateIsland(this.seed);
    this.map = new IslandMap(this.tiles, () => this.stage, (s) => landRadius(this, s));
    this.network = new RoadNetwork(this);
    this.rivals = new Rivals(this, (e) => this.emit(e), () => this.landChanged(), rivalCount(this.mode));
    if (save) loadGame(this, save);
    else {
      Object.assign(this.res, START_RES);
      this.rivals.load(undefined);
      this.map.setForeign(this.rivals.foreignTiles());
      this.map.refresh();
      this.addBuilding('hall', CENTER, CENTER);
    }
    this.rivals.refreshBorders(false);
  }

  /** Chooses how many rivals a new game has, before it is played. */
  setMode(mode: GameModeId) {
    this.mode = mode;
    this.rivals.setCount(rivalCount(mode));
    this.rivals.load(undefined);
    this.landChanged();
  }

  toSave(): SaveData {
    return saveGame(this);
  }

  tick(dt: number) {
    simulate(this, dt);
    this.hands.tick(dt);
    this.boons.tick(dt);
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
    rival.town.res.gold += pay;
    t.left -= dt;
    if (t.left <= 0) this.endTribute(`Your tribute to ${rival.name} is paid off.`);
  }

  /** The player no longer pays tribute. */
  endTribute(text: string) {
    if (!this.tribute) return;
    this.tribute = null;
    this.toast(text, 'good');
  }
  /** Time away from the game: the economy runs on, but no raiders come while nobody can watch the coast. */
  catchUp(seconds: number) {
    for (let left = seconds; left > 0; left -= CATCH_UP_STEP) simulate(this, Math.min(CATCH_UP_STEP, left));
  }

  // ---------- events ----------
  on(fn: (e: GameEvent) => void) {
    this.listeners.push(fn);
  }
  private emit(e: GameEvent) {
    for (const fn of this.listeners) fn(e);
  }
  toast(text: string, kind: ToastKind = 'info') {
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
  nodeAt(x: number, y: number) {
    return this.tileAt(x, y)?.node ?? null;
  }
  buildingAt(x: number, y: number) {
    return this.index.at(x, y);
  }
  count(type: BuildingId) {
    return rules.countOf(this, type);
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
    return rules.haulLoss(this, b);
  }

  // ---------- costs ----------
  costOf(type: BuildingId, countOffset = 0): Cost {
    return rules.costOf(this, type, countOffset);
  }
  get roadCost() {
    return this.boons.roadCost;
  }
  stageCost(): Cost | null {
    return rules.stageCost(this);
  }
  /** Drachmae paid to tear a building down, and the share of its price given back. */
  get demolishTerms() {
    return this.boons.demolishTerms(DEMOLISH_COST.building);
  }
  foodStock() {
    return rules.foodStock(this);
  }
  canAfford(c: Cost) {
    return rules.canAfford(this, c);
  }
  pay(c: Cost) {
    rules.pay(this, c);
  }
  refund(c: Cost, share = 1) {
    for (const [r, v] of costEntries(c)) this.res[r] += share === 1 ? v : Math.floor(v * share);
  }

  // ---------- building ----------
  placementError(type: BuildingId, x: number, y: number): string | null {
    return rules.placementError(this, type, x, y);
  }

  place(type: BuildingId, x: number, y: number): boolean {
    const err = this.placementError(type, x, y);
    if (err) {
      this.toast(err, 'error');
      return false;
    }
    const cost = this.costOf(type);
    this.pay(cost);
    this.undo.record(this.addBuilding(type, x, y), cost);
    if (!BUILDINGS[type].decor && !this.isLinked({ x, y })) this.toast('Connect it to the Agora with a road (R) so it can work.');
    if (type === 'harbor' && this.count('harbor') === 1)
      this.toast('Your harbor trades for you: open the Trade panel at the top to choose what to sell or buy, and with whom.');
    return true;
  }

  addBuilding(type: BuildingId, x: number, y: number, opts: { paused?: boolean; annexed?: boolean } = {}) {
    const building: Building = { id: this.nextId++, type, x, y, status: 'ok', eff: 0, paused: !!opts.paused, assigned: 0, haul: -1 };
    if (opts.annexed) building.annexed = true;
    this.buildings.push(building);
    this.index.add(building);
    this.network.invalidate();
    this.mapRevision++;
    return building;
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
    const terms = this.demolishTerms;
    if (b.type === 'hall' || !this.payDemolish(terms.fee)) return false;
    this.removeBuilding(b);
    // refund part of what the last one of this type cost
    this.refund(this.costOf(b.type), terms.refund);
    return true;
  }

  removeBuilding(b: Building) {
    this.buildings = this.buildings.filter((o) => o !== b);
    this.index.remove(b);
    this.network.invalidate();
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
    return rules.roadError(this, x, y);
  }

  placeRoad(x: number, y: number, quiet = false): boolean {
    const err = this.roadError(x, y);
    if (err) {
      if (!quiet) this.toast(err, 'error');
      return false;
    }
    this.pay(this.roadCost);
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

  // ---------- technologies ----------
  techState(id: string) {
    return rules.techState(this, id);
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
    return rules.popCap(this);
  }

  // ---------- island stages ----------
  upgradeStage() {
    const c = this.stageCost();
    if (!c || !this.canAfford(c)) return;
    this.pay(c);
    const from = this.stage;
    growLand(this, () => this.stage++);
    this.emit({ type: 'stage', from, to: this.stage });
    refundStranded(this);
  }

  /** The Rising Seabed boon: new land around the island without a new stage. */
  raiseLand() {
    growLand(this, () => {});
    refundStranded(this);
  }

  /** A rival island grew or was annexed: the sea and the coast change around it, and borders may have formed. */
  landChanged() {
    this.map.setForeign(this.rivals.foreignTiles());
    this.map.refresh();
    openSeaChannels(this);
    this.network.invalidate();
    this.rivals.refreshBorders();
    this.mapRevision++;
    refundStranded(this);
  }

  /** Hoplites on duty in the barracks, less those away on an expedition, the strength of each, and the barracks' places. */
  hoplites() {
    const men = rules.barracksMen(this);
    return { ...men, count: Math.max(0, men.count - this.expeditions.away) };
  }

  /** Land of the player's island or of a rival. */
  isGround(x: number, y: number) {
    return this.isActive(x, y) || !!this.rivals.landAt(x, y);
  }

  /** Takes over a rival island the player conquered. */
  annex(r: Rival) {
    annex(this, r);
  }
}
