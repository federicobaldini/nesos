// The game state and the player's actions: building, roads, demolishing, research, island stages and saving.
// The island's shape lives in IslandMap, the roads in RoadNetwork and each step's economy in simulation.ts.
import { BUILDINGS, CATCH_UP_STEP, DEFAULT_KIND, DEFAULT_MODE, DEMOLISH_COST, GAME_MODES, OLD_SAVE_MODE, REQUEST, START_POP, START_RES, TECHS, type GameModeId, type IslandKindId, type BuildingId, type Cost, type NodeType, type ResourceId } from './defs';
import { annex } from './annex';
import { Feats } from './feats';
import { Feasts } from './feasts';
import { Hands } from './handwork';
import { Happiness } from './happiness';
import { Boons } from './boons';
import { BuildingIndex } from './buildingIndex';
import { loadGame, saveGame } from './gameSave';
import { CENTER, generateIsland, type Tile } from './island';
import { kindDef, randomSeed } from './islandCode';
import { IslandMap } from './islandMap';
import { growLand, landRadius, openSeaChannels, refundStranded } from './landGrowth';
import * as demolition from './demolition';
import { Expeditions } from './expeditions';
import { Raids } from './raids';
import { Requests } from './requests';
import { Rivals } from './rivalRoster';
import type { Rival } from './rivals';
import { RoadNetwork } from './roads';
import { simulate } from './simulation';
import { TechBonuses } from './techBonuses';
import { Trade } from './trade';
import { Tribute } from './tribute';
import { BuildUndo } from './undo';
import { Victory } from './victory';
import { Wonder, type WonderState } from './wonder';
import * as rules from './town';
import type { Town } from './town';
import { costEntries, tileIndex, zeroRes, type Building, type GameEvent, type SaveData, type ToastKind } from './types';

const rivalCount = (mode: GameModeId) => GAME_MODES.find((m) => m.id === mode)!.rivals;

export class Game implements Town {
  private listeners: ((e: GameEvent) => void)[] = [];
  seed: number;
  /** How many rival islands share the sea. */
  mode: GameModeId;
  /** What sets the land apart. */
  kind: IslandKindId;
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
  readonly feasts = new Feasts(this, (e) => this.emit(e));
  /** The Great Temple. */
  readonly wonder = new Wonder(this, (e) => this.emit(e));
  readonly victory = new Victory(this, (e) => this.emit(e));
  /** Optional goals. */
  readonly feats = new Feats(this, (e) => this.emit(e));
  /** What ports and citizens ask for. */
  readonly requests = new Requests(this, (e) => this.emit(e));
  /** Gathering and working buildings by clicking on them. */
  readonly hands = new Hands(this);
  readonly undo = new BuildUndo(this);
  /** The player's own attacks on the rival islands. */
  readonly expeditions = new Expeditions(this, (e) => this.emit(e));
  /** The rival islands out at sea, where the raiders come from. */
  readonly rivals: Rivals;
  /** What the player pays a rival that took the agora. */
  readonly tribute = new Tribute(this);
  /** Tiles whose tree/rock was cleared with the demolish tool. */
  readonly cleared = new Set<number>();
  private nextId = 1;

  constructor(save?: SaveData, mode: GameModeId = DEFAULT_MODE, kind: IslandKindId = DEFAULT_KIND) {
    this.seed = save?.seed ?? randomSeed();
    this.mode = save ? (save.mode ?? OLD_SAVE_MODE) : mode;
    this.kind = save ? (save.kind ?? DEFAULT_KIND) : kind;
    this.bonuses.setInnate(kindDef(this.kind).effects);
    this.tiles = generateIsland(this.seed, 0, this.kind);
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

  /** Moves a new game to another island, before it is played. */
  settle(seed: number, kind: IslandKindId) {
    this.seed = seed;
    this.kind = kind;
    this.bonuses.setInnate(kindDef(kind).effects);
    generateIsland(seed, 0, kind).forEach((t, i) => (this.tiles[i] = t));
    this.setMode(this.mode);
  }

  toSave(): SaveData {
    return saveGame(this);
  }

  tick(dt: number) {
    this.live(dt);
    this.victory.tick(dt);
    this.wonder.tick();
    this.requests.tick(dt);
    this.hands.tick(dt);
    this.boons.tick(dt);
    this.rivals.tick(dt);
    this.raids.tick(dt);
    this.expeditions.tick(dt);
    this.tribute.tick(dt);
    this.feats.tick(dt);
  }

  /** Time away from the game: the economy runs on, but no raiders come while nobody can watch the coast. */
  catchUp(seconds: number) {
    for (let left = seconds; left > 0; left -= CATCH_UP_STEP) this.live(Math.min(CATCH_UP_STEP, left));
  }

  /** What goes on whether or not the player is there. */
  private live(dt: number) {
    simulate(this, dt);
    this.feasts.tick(dt);
    this.wonder.work(dt);
  }
  get feasting() {
    return this.feasts.on;
  }
  get cheer() {
    return this.requests.cheer > 0 ? REQUEST.cheer.happiness : 0;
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
  isLinked(b: { x: number; y: number; type: BuildingId }) {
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
    const b = this.addBuilding(type, x, y);
    this.undo.record(b, cost);
    if (!BUILDINGS[type].decor && !this.isLinked(b)) this.toast('Connect it to the Agora with a road (R) so it can work.');
    if (type === 'harbor' && this.count('harbor') === 1)
      this.toast('Your harbor trades for you: open the Trade panel at the top to choose what to sell or buy, and with whom.');
    return true;
  }

  addBuilding(type: BuildingId, x: number, y: number, opts: { paused?: boolean; annexed?: boolean; wonder?: WonderState } = {}) {
    const building: Building = { id: this.nextId++, type, x, y, status: 'ok', eff: 0, paused: !!opts.paused, assigned: 0, haul: -1 };
    if (opts.annexed) building.annexed = true;
    if (type === 'greatTemple') building.wonder = { phase: 0, left: 0, ...opts.wonder };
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

  demolish(b: Building) {
    return demolition.demolish(this, b);
  }
  /** Demolish tool: removes whatever stands on a tile. */
  clearTile(x: number, y: number) {
    return demolition.clearTile(this, x, y);
  }

  removeBuilding(b: Building) {
    this.buildings = this.buildings.filter((o) => o !== b);
    this.index.remove(b);
    this.network.invalidate();
    this.mapRevision++;
  }

  // ---------- roads ----------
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
    this.victory.checkConquest();
  }
}
