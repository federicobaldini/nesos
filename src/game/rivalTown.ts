// A rival island's town: its goods, people, buildings, roads, technologies and trade, run by the same rules
// and the same simulation as the player's island.
import { BUILDINGS, NODES, ROAD_COST, START_POP, START_RES, TECHS, type BuildingId, type Cost, type NodeType, type ResourceId } from './defs';
import { BuildingIndex } from './buildingIndex';
import { Happiness } from './happiness';
import { RoadNetwork } from './roads';
import { simulate } from './simulation';
import { TechBonuses } from './techBonuses';
import { Trade, type TradeSave } from './trade';
import { canAfford, costOf, pay, placementError, roadError, stageCost, techState, type Town, type TownBoons } from './town';
import { DIRS4, tileIndex, zeroRes, type Building } from './types';

/** What a town needs to know about the land under it and the water around it. */
export interface TownGround {
  isLand(x: number, y: number): boolean;
  nodeAt(x: number, y: number): NodeType | null;
  /** Land of any island, the player's included: anything but water. */
  isGround(x: number, y: number): boolean;
  touchesSea(x: number, y: number): boolean;
}

export interface TownSave {
  stage: number;
  res: Partial<Record<ResourceId, number>>;
  pop: number;
  techs: string[];
  buildings: { type: BuildingId; x: number; y: number }[];
  roads: number[];
  trade: TradeSave;
}

const NO_AUTOMATONS: ReadonlySet<Building> = new Set();

/**
 * A rival has no Sanctuary, so no boons: its hooks are neutral, but for the share of their usual output its buildings make,
 * which the difficulty and the player's Envoys set.
 */
class RivalBoons implements TownBoons {
  readonly workShare = 1;
  readonly freeHaul = false;
  readonly stageCostMult = 1;
  readonly roadCost = ROAD_COST;
  constructor(private output: () => number) {}
  automatons() {
    return NO_AUTOMATONS as Set<Building>;
  }
  stalled() {
    return false;
  }
  prodMult() {
    return this.output();
  }
  outputs(type: BuildingId) {
    return BUILDINGS[type].produces;
  }
  buildCost(_type: BuildingId, cost: Cost) {
    return cost;
  }
}

export class RivalTown implements Town {
  stage = 0;
  readonly res = zeroRes();
  pop = START_POP;
  fed = 1;
  workersFree = 0;
  readonly rates = zeroRes();
  buildings: Building[] = [];
  private readonly index = new BuildingIndex();
  readonly techs = new Set<string>();
  readonly bonuses = new TechBonuses(this.techs);
  readonly boons: TownBoons;
  readonly network = new RoadNetwork(this);
  readonly trade = new Trade(this, () => {});
  readonly happiness = new Happiness(this);
  readonly feasting = false;
  readonly cheer = 0;
  /** Bumped whenever its buildings, roads or stage change, so views can cache what they drew from it. */
  revision = 0;
  private nextId = 1;

  constructor(
    private ground: TownGround,
    /** Output share of its buildings (see RivalBoons). */
    output: () => number,
  ) {
    this.boons = new RivalBoons(output);
  }

  /** A new town: its agora on the island's centre, and what every island starts with. */
  found(x: number, y: number) {
    Object.assign(this.res, START_RES);
    this.add('hall', x, y);
  }

  step(dt: number) {
    simulate(this, dt);
  }

  // ---------- the land ----------
  isActive(x: number, y: number) {
    return this.ground.isLand(x, y);
  }
  isCoast(x: number, y: number) {
    return this.isActive(x, y) && DIRS4.some(([dx, dy]) => !this.ground.isGround(x + dx, y + dy));
  }
  touchesSea(x: number, y: number) {
    return this.ground.touchesSea(x, y);
  }
  nodeAt(x: number, y: number) {
    return this.ground.nodeAt(x, y);
  }
  isRoad(x: number, y: number) {
    return this.network.isRoad(x, y);
  }
  buildingAt(x: number, y: number) {
    return this.index.at(x, y);
  }
  adjacentNodes(x: number, y: number, type: NodeType) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.isActive(x + dx, y + dy) && this.nodeAt(x + dx, y + dy) === type) n++;
    return n;
  }
  isLinked(b: { x: number; y: number; type?: BuildingId }) {
    return this.network.isLinked(b);
  }

  // ---------- what it does, by the player's rules ----------
  build(type: BuildingId, x: number, y: number) {
    if (placementError(this, type, x, y)) return false;
    pay(this, costOf(this, type));
    this.add(type, x, y);
    return true;
  }
  placeRoad(x: number, y: number) {
    if (roadError(this, x, y)) return false;
    pay(this, this.boons.roadCost);
    this.network.add(tileIndex(x, y));
    this.revision++;
    return true;
  }
  remove(b: Building) {
    this.buildings = this.buildings.filter((o) => o !== b);
    this.index.remove(b);
    this.network.invalidate();
    this.revision++;
  }
  /** Grows a stage if it can pay for it. */
  upgrade() {
    const c = stageCost(this);
    if (!c || !canAfford(this, c)) return false;
    pay(this, c);
    this.stage++;
    this.revision++;
    return true;
  }
  research(id: string) {
    const tech = TECHS.find((t) => t.id === id);
    if (!tech || techState(this, id) !== 'available' || !canAfford(this, tech.cost)) return false;
    pay(this, tech.cost);
    this.techs.add(id);
    return true;
  }
  /** Gathers by hand from a tree, rock, bush or copper vein, as a click does. */
  gather(node: NodeType) {
    this.res[NODES[node].gives] += this.bonuses.clickPower;
  }

  private add(type: BuildingId, x: number, y: number) {
    const building: Building = { id: this.nextId++, type, x, y, status: 'ok', eff: 0, paused: false, assigned: 0, haul: -1 };
    this.buildings.push(building);
    this.index.add(building);
    this.network.invalidate();
    this.revision++;
  }

  // ---------- saving ----------
  toSave(): TownSave {
    return {
      stage: this.stage,
      res: { ...this.res },
      pop: this.pop,
      techs: [...this.techs],
      buildings: this.buildings.map((b) => ({ type: b.type, x: b.x, y: b.y })),
      roads: [...this.network.tiles],
      trade: this.trade.toSave(),
    };
  }
  load(s: TownSave) {
    this.stage = s.stage;
    Object.assign(this.res, s.res);
    this.pop = s.pop;
    for (const id of s.techs) this.techs.add(id);
    for (const b of s.buildings) this.add(b.type, b.x, b.y);
    for (const i of s.roads) this.network.add(i);
    this.trade.load(s.trade, undefined);
  }
}
