// Core simulation: resources, population, buildings, selling and island stages.
import {
  BUILDINGS,
  NODES,
  RESOURCE_IDS,
  RESOURCES,
  STAGES,
  type BuildingId,
  type Cost,
  type NodeType,
  type ResourceId,
} from './defs';
import { CENTER, SIZE, generateIsland, type Tile } from './island';

export type Status = 'ok' | 'noWorkers' | 'noInput';

export interface Building {
  id: number;
  type: BuildingId;
  x: number;
  y: number;
  status: Status;
  /** Current output multiplier (for display). */
  eff: number;
}

export interface SaveData {
  version: 1;
  seed: number;
  stage: number;
  res: Record<ResourceId, number>;
  sell: Record<ResourceId, boolean>;
  pop: number;
  toolLevel: number;
  buildings: { type: BuildingId; x: number; y: number }[];
  savedAt: number;
}

export type ToastKind = 'info' | 'error' | 'good';
export type GameEvent =
  | { type: 'toast'; text: string; kind: ToastKind }
  | { type: 'stage'; from: number; to: number };

export const zeroRes = (): Record<ResourceId, number> => ({
  wood: 0,
  stone: 0,
  food: 0,
  planks: 0,
  bricks: 0,
  gold: 0,
});

export const costEntries = (c: Cost) => Object.entries(c) as [ResourceId, number][];

const FOOD_PER_POP = 0.06;
const POP_GROWTH = 0.2;
const COST_GROWTH = 1.15;
const HALL_POP = [3, 5, 8, 12];
export const MAX_TOOL_LEVEL = 5;

const DIRS4 = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export class Game {
  seed: number;
  tiles: Tile[];
  stage = 0;
  res = zeroRes();
  sell: Record<ResourceId, boolean> = {
    wood: false,
    stone: false,
    food: false,
    planks: false,
    bricks: false,
    gold: false,
  };
  pop = 2;
  toolLevel = 0;
  buildings: Building[] = [];
  /** Smoothed net change per second, for the HUD. */
  rates = zeroRes();
  workersFree = 0;
  fed = 1;

  private active: boolean[] = [];
  private coast: boolean[] = [];
  private nextId = 1;
  private listeners: ((e: GameEvent) => void)[] = [];

  constructor(save?: SaveData) {
    this.seed = save?.seed ?? Math.floor(Math.random() * 1e9);
    this.tiles = generateIsland(this.seed);
    if (save) {
      this.stage = Math.min(save.stage, STAGES.length - 1);
      Object.assign(this.res, save.res);
      Object.assign(this.sell, save.sell);
      this.pop = save.pop;
      this.toolLevel = save.toolLevel;
      this.refreshMaps();
      for (const b of save.buildings) this.addBuilding(b.type, b.x, b.y);
    } else {
      this.res.wood = 5;
      this.res.food = 15;
      this.refreshMaps();
      this.addBuilding('hall', CENTER, CENTER);
    }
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

  // ---------- map queries ----------
  inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
  }
  tileAt(x: number, y: number): Tile | undefined {
    return this.inBounds(x, y) ? this.tiles[y * SIZE + x] : undefined;
  }
  activeFor(stage: number, x: number, y: number) {
    const t = this.tileAt(x, y);
    return !!t && t.land && t.dist <= STAGES[stage].radius;
  }
  isActive(x: number, y: number) {
    return this.inBounds(x, y) && this.active[y * SIZE + x];
  }
  /** Active land touching non-active tiles: shown as sand. */
  isCoast(x: number, y: number) {
    return this.inBounds(x, y) && this.coast[y * SIZE + x];
  }
  private refreshMaps() {
    this.active = this.tiles.map((t) => this.activeFor(this.stage, t.x, t.y));
    this.coast = this.tiles.map(
      (t) => this.isActive(t.x, t.y) && DIRS4.some(([dx, dy]) => !this.isActive(t.x + dx, t.y + dy)),
    );
  }
  /** Direction of an adjacent water tile, if any (used to draw boats at docks). */
  waterDir(x: number, y: number): [number, number] | null {
    for (const [dx, dy] of DIRS4) if (!this.isActive(x + dx, y + dy)) return [dx, dy];
    return null;
  }
  adjacentNodes(x: number, y: number, type: NodeType) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (this.isActive(x + dx, y + dy) && this.tileAt(x + dx, y + dy)!.node === type) n++;
      }
    return n;
  }
  buildingAt(x: number, y: number) {
    return this.buildings.find((b) => b.x === x && b.y === y);
  }
  count(type: BuildingId) {
    return this.buildings.filter((b) => b.type === type).length;
  }

  // ---------- costs ----------
  costOf(type: BuildingId, countOffset = 0): Cost {
    const n = Math.max(0, this.count(type) + countOffset);
    const out: Cost = {};
    for (const [r, v] of costEntries(BUILDINGS[type].cost)) out[r] = Math.ceil(v * COST_GROWTH ** n);
    return out;
  }
  canAfford(c: Cost) {
    return costEntries(c).every(([r, v]) => this.res[r] >= v);
  }
  private pay(c: Cost) {
    for (const [r, v] of costEntries(c)) this.res[r] -= v;
  }

  // ---------- actions ----------
  placementError(type: BuildingId, x: number, y: number): string | null {
    const def = BUILDINGS[type];
    if (this.stage < def.stage) return 'Locked';
    if (!this.isActive(x, y)) return 'Not on the island';
    if (this.tileAt(x, y)!.node || this.buildingAt(x, y)) return 'Tile is occupied';
    if (def.placement === 'grass' && this.isCoast(x, y)) return 'Needs grass, not sand';
    if (def.placement === 'coast' && !this.isCoast(x, y)) return 'Must be built on the coast';
    if (def.needsAdjacent && this.adjacentNodes(x, y, def.needsAdjacent) === 0)
      return `Needs ${NODES[def.needsAdjacent].plural} nearby`;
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
    if (type === 'dock' && this.count('dock') === 1)
      this.toast('Tip: toggle 💰 on the resources at the top to choose what your docks sell.');
    return true;
  }

  private addBuilding(type: BuildingId, x: number, y: number) {
    this.buildings.push({ id: this.nextId++, type, x, y, status: 'ok', eff: 0 });
  }

  demolish(b: Building) {
    if (b.type === 'hall') return;
    this.buildings = this.buildings.filter((o) => o !== b);
    // Refund half of what the last one of this type cost.
    for (const [r, v] of costEntries(this.costOf(b.type))) this.res[r] += Math.floor(v / 2);
  }

  get clickPower() {
    return 2 ** this.toolLevel;
  }

  gather(x: number, y: number): { res: ResourceId; amount: number } | null {
    const t = this.tileAt(x, y);
    if (!t?.node || !this.isActive(x, y)) return null;
    const res = NODES[t.node].gives;
    const amount = this.clickPower;
    this.res[res] += amount;
    return { res, amount };
  }

  toolCost(): Cost | null {
    if (this.toolLevel >= MAX_TOOL_LEVEL) return null;
    return { gold: Math.round(15 * 4 ** this.toolLevel) };
  }

  upgradeTools() {
    const c = this.toolCost();
    if (!c || !this.canAfford(c)) return;
    this.pay(c);
    this.toolLevel++;
    this.toast(`Better tools! Each click now gives ${this.clickPower}.`, 'good');
  }

  popCap() {
    let cap = HALL_POP[this.stage];
    for (const b of this.buildings) cap += BUILDINGS[b.type].popCap ?? 0;
    return cap;
  }

  upgradeStage() {
    const c = STAGES[this.stage].cost;
    if (!c || !this.canAfford(c)) return;
    this.pay(c);
    const from = this.stage;
    this.stage++;
    this.refreshMaps();
    this.emit({ type: 'stage', from, to: this.stage });
    // Coastal buildings left inland by the new land are packed up with a full refund.
    const stranded = this.buildings.filter((b) => BUILDINGS[b.type].placement === 'coast' && !this.isCoast(b.x, b.y));
    for (const b of stranded) {
      this.buildings = this.buildings.filter((o) => o !== b);
      for (const [r, v] of costEntries(this.costOf(b.type))) this.res[r] += v;
    }
    if (stranded.length)
      this.toast(`${stranded.length} coastal building(s) ended up inland and were refunded. Rebuild them on the new coast!`);
  }

  // ---------- simulation ----------
  tick(dt: number) {
    if (dt <= 0) return;
    const inst = zeroRes();

    // Feed the population.
    const need = this.pop * FOOD_PER_POP * dt;
    const eaten = Math.min(need, this.res.food);
    this.res.food -= eaten;
    inst.food -= eaten / dt;
    this.fed = need > 0 ? eaten / need : 1;

    const cap = this.popCap();
    if (this.fed > 0.99) this.pop = Math.min(cap, this.pop + POP_GROWTH * dt);
    if (this.pop > cap) this.pop = cap;
    // Hungry people work at half speed.
    const morale = 0.5 + 0.5 * this.fed;

    let free = Math.floor(this.pop + 1e-6);
    const lighthouse = this.buildings.some((b) => b.type === 'lighthouse' && b.status === 'ok');
    let sellCap = 0;

    for (const b of this.buildings) {
      const def = BUILDINGS[b.type];
      if (def.workers > 0) {
        if (free < def.workers) {
          b.status = 'noWorkers';
          b.eff = 0;
          continue;
        }
        free -= def.workers;
      }
      let mult = morale;
      if (def.needsAdjacent) mult *= Math.min(3, this.adjacentNodes(b.x, b.y, def.needsAdjacent));
      if (def.sells) {
        if (lighthouse) mult *= 1.5;
        sellCap += def.sells * mult;
      }
      let ratio = 1;
      if (def.consumes) {
        for (const [r, rate] of costEntries(def.consumes)) {
          const want = rate * mult * dt;
          if (want > 0) ratio = Math.min(ratio, this.res[r] / want);
        }
        ratio = Math.max(0, Math.min(1, ratio));
        for (const [r, rate] of costEntries(def.consumes)) {
          const used = rate * mult * dt * ratio;
          this.res[r] -= used;
          inst[r] -= used / dt;
        }
      }
      if (def.produces) {
        for (const [r, rate] of costEntries(def.produces)) {
          const made = rate * mult * dt * ratio;
          this.res[r] += made;
          inst[r] += made / dt;
        }
      }
      b.eff = mult * ratio;
      b.status = def.consumes && ratio < 0.05 ? 'noInput' : 'ok';
    }
    this.workersFree = free;

    // Docks ship the most valuable selected goods first.
    let budget = sellCap * dt;
    const order = RESOURCE_IDS.filter((r) => this.sell[r] && RESOURCES[r].price > 0).sort(
      (a, b) => RESOURCES[b].price - RESOURCES[a].price,
    );
    for (const r of order) {
      if (budget <= 0) break;
      const amt = Math.min(budget, this.res[r]);
      if (amt <= 0) continue;
      this.res[r] -= amt;
      budget -= amt;
      const gold = amt * RESOURCES[r].price;
      this.res.gold += gold;
      inst[r] -= amt / dt;
      inst.gold += gold / dt;
    }

    const k = Math.min(1, dt * 1.5);
    for (const r of RESOURCE_IDS) this.rates[r] += (inst[r] - this.rates[r]) * k;
  }

  toSave(): SaveData {
    return {
      version: 1,
      seed: this.seed,
      stage: this.stage,
      res: { ...this.res },
      sell: { ...this.sell },
      pop: this.pop,
      toolLevel: this.toolLevel,
      buildings: this.buildings.map((b) => ({ type: b.type, x: b.x, y: b.y })),
      savedAt: Date.now(),
    };
  }
}
