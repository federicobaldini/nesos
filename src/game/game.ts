// Core simulation: resources, population, buildings, selling and island stages.
import {
  BUILDINGS,
  NODES,
  RESOURCE_IDS,
  RESOURCES,
  STAGES,
  TECHS,
  type BuildingId,
  type TechEffect,
  type Cost,
  type NodeType,
  type ResourceId,
} from './defs';
import { CENTER, SIZE, generateIsland, type Tile } from './island';

export type Status = 'ok' | 'noRoad' | 'noWorkers' | 'noInput';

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
  version: 2;
  seed: number;
  stage: number;
  res: Record<ResourceId, number>;
  sell: Record<ResourceId, boolean>;
  pop: number;
  techs?: string[];
  buildings: { type: BuildingId; x: number; y: number }[];
  roads?: number[];
  /** Tiles whose tree/rock was cleared with the demolish tool. */
  cleared?: number[];
  /** Tiles kept as sea so coastal buildings stay on the water after the island grows. */
  inlets?: number[];
  savedAt: number;
}

export type ToastKind = 'info' | 'error' | 'good';
export type GameEvent =
  | { type: 'toast'; text: string; kind: ToastKind }
  | { type: 'stage'; from: number; to: number };

export const zeroRes = (): Record<ResourceId, number> =>
  Object.fromEntries(RESOURCE_IDS.map((r) => [r, 0])) as Record<ResourceId, number>;

export const costEntries = (c: Cost) => Object.entries(c) as [ResourceId, number][];

const FOOD_PER_POP = 0.06;
const POP_GROWTH = 0.2;
const COST_GROWTH = 1.15;
const HALL_POP = [3, 5, 8, 12];
export const ROAD_COST: Cost = { stone: 1 };
/** Drachmae paid to the workers who tear down a road or a building. Pines and rocks are cleared for free. */
export const DEMOLISH_COST = { road: 1, building: 10 };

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
  sell = Object.fromEntries(RESOURCE_IDS.map((r) => [r, false])) as Record<ResourceId, boolean>;
  pop = 2;
  /** Researched technology ids. */
  techs = new Set<string>();
  buildings: Building[] = [];
  /** Smoothed net change per second, for the HUD. */
  rates = zeroRes();
  workersFree = 0;
  fed = 1;

  /** Tile indices covered by road. */
  roads = new Set<number>();
  private cleared = new Set<number>();
  private inlets = new Set<number>();
  /** Road tiles linked to the Agora (recomputed lazily). */
  private connected = new Set<number>();
  private networkDirty = true;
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
      for (const id of save.techs ?? []) this.techs.add(id);
      for (const i of save.inlets ?? []) this.inlets.add(i);
      this.refreshMaps();
      for (const b of save.buildings) this.addBuilding(b.type, b.x, b.y);
      for (const i of save.roads ?? []) this.roads.add(i);
      for (const i of save.cleared ?? []) {
        this.cleared.add(i);
        this.tiles[i].node = null;
      }
    } else {
      this.res.wood = 5;
      this.res.stone = 6;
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
    return !!t && t.land && t.dist <= STAGES[stage].radius && !this.inlets.has(y * SIZE + x);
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
  /** Direction of an adjacent water tile, if any (used to draw boats). */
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
  isRoad(x: number, y: number) {
    return this.inBounds(x, y) && this.roads.has(y * SIZE + x);
  }
  private hall() {
    return this.buildings.find((b) => b.type === 'hall')!;
  }
  /** Flood-fill the road network outward from the Agora. */
  private refreshNetwork() {
    this.networkDirty = false;
    this.connected.clear();
    const h = this.hall();
    const queue: number[] = [];
    for (const [dx, dy] of DIRS4) {
      const i = (h.y + dy) * SIZE + h.x + dx;
      if (this.isRoad(h.x + dx, h.y + dy)) {
        this.connected.add(i);
        queue.push(i);
      }
    }
    while (queue.length) {
      const i = queue.pop()!;
      const x = i % SIZE;
      const y = (i - x) / SIZE;
      for (const [dx, dy] of DIRS4) {
        const j = (y + dy) * SIZE + x + dx;
        if (this.isRoad(x + dx, y + dy) && !this.connected.has(j)) {
          this.connected.add(j);
          queue.push(j);
        }
      }
    }
  }
  isConnectedRoad(x: number, y: number) {
    if (this.networkDirty) this.refreshNetwork();
    return this.connected.has(y * SIZE + x);
  }
  /** A building works only if it touches the Agora or a road linked to it. */
  isLinked(b: { x: number; y: number; type?: BuildingId }) {
    if (b.type === 'hall') return true;
    const h = this.hall();
    return DIRS4.some(
      ([dx, dy]) => (b.x + dx === h.x && b.y + dy === h.y) || this.isConnectedRoad(b.x + dx, b.y + dy),
    );
  }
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
    this.roads.add(y * SIZE + x);
    this.networkDirty = true;
    return true;
  }
  /** Demolish tool: removes a road, a building (not the Agora) or a tree/rock (giving a few resources). */
  clearTile(x: number, y: number): 'road' | 'building' | 'node' | null {
    const t = this.tileAt(x, y);
    if (t?.node && this.isActive(x, y)) {
      this.res[NODES[t.node].gives] += 5;
      t.node = null;
      this.cleared.add(y * SIZE + x);
      return 'node';
    }
    if (this.isRoad(x, y)) {
      if (!this.payDemolish(DEMOLISH_COST.road)) return null;
      this.roads.delete(y * SIZE + x);
      this.networkDirty = true;
      return 'road';
    }
    const b = this.buildingAt(x, y);
    if (b && b.type !== 'hall') return this.demolish(b) ? 'building' : null;
    return null;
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
    if (this.tileAt(x, y)!.node || this.buildingAt(x, y) || this.isRoad(x, y)) return 'Tile is occupied';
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
    if (!this.isLinked({ x, y })) this.toast('Connect it to the Agora with a road (R) so it can work.');
    if (type === 'harbor' && this.count('harbor') === 1)
      this.toast('Your harbor sells the goods marked for sale: use the coin buttons on the resources at the top.');
    return true;
  }

  private addBuilding(type: BuildingId, x: number, y: number) {
    this.buildings.push({ id: this.nextId++, type, x, y, status: 'ok', eff: 0 });
  }

  private payDemolish(gold: number) {
    if (this.res.gold < gold) {
      this.toast(`Demolishing costs ${gold} drachmae`, 'error');
      return false;
    }
    this.res.gold -= gold;
    return true;
  }

  demolish(b: Building): boolean {
    if (b.type === 'hall' || !this.payDemolish(DEMOLISH_COST.building)) return false;
    this.buildings = this.buildings.filter((o) => o !== b);
    // Refund half of what the last one of this type cost.
    for (const [r, v] of costEntries(this.costOf(b.type))) this.res[r] += Math.floor(v / 2);
    return true;
  }

  get clickPower() {
    return this.techMult((e) => (e.kind === 'click' ? e.mult : undefined));
  }

  gather(x: number, y: number): { res: ResourceId; amount: number } | null {
    const t = this.tileAt(x, y);
    if (!t?.node || !this.isActive(x, y)) return null;
    const res = NODES[t.node].gives;
    const amount = this.clickPower;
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

  private techEffects(): TechEffect[] {
    return TECHS.filter((t) => this.techs.has(t.id)).flatMap((t) => t.effects);
  }
  private techMult(match: (e: TechEffect) => number | undefined) {
    return this.techEffects().reduce((m, e) => m * (match(e) ?? 1), 1);
  }
  prodMult(type: BuildingId) {
    return this.techMult((e) =>
      e.kind === 'allProduction' ? e.mult : e.kind === 'production' && e.building === type ? e.mult : undefined,
    );
  }
  get sellMult() {
    return this.techMult((e) => (e.kind === 'sell' ? e.mult : undefined));
  }
  get housingBonus() {
    return this.techEffects().reduce((n, e) => n + (e.kind === 'housing' ? e.add : 0), 0);
  }

  popCap() {
    let cap = HALL_POP[this.stage];
    for (const b of this.buildings)
      if (b.status !== 'noRoad' && BUILDINGS[b.type].popCap) cap += BUILDINGS[b.type].popCap! + this.housingBonus;
    return cap;
  }

  upgradeStage() {
    const c = STAGES[this.stage].cost;
    if (!c || !this.canAfford(c)) return;
    this.pay(c);
    // Remember which way each coastal building faces the sea, before new land rises.
    const seaward = new Map<Building, [number, number]>();
    for (const b of this.buildings) {
      if (BUILDINGS[b.type].placement !== 'coast') continue;
      let best: [number, number] | null = null;
      let bestDot = -Infinity;
      for (const [dx, dy] of DIRS4) {
        if (this.isActive(b.x + dx, b.y + dy)) continue;
        const dot = dx * (b.x - CENTER) + dy * (b.y - CENTER);
        if (dot > bestDot) [best, bestDot] = [[dx, dy], dot];
      }
      if (best) seaward.set(b, best);
    }
    const from = this.stage;
    this.stage++;
    // Keep a channel of sea open in front of each coastal building, out to the new shoreline.
    for (const [b, [dx, dy]] of seaward) {
      let x = b.x + dx;
      let y = b.y + dy;
      while (this.activeFor(this.stage, x, y)) {
        this.inlets.add(y * SIZE + x);
        x += dx;
        y += dy;
      }
    }
    this.refreshMaps();
    this.emit({ type: 'stage', from, to: this.stage });
    // Safety net: a coastal building that still ended up inland is packed up with a full refund.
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
      if (!this.isLinked(b)) {
        b.status = 'noRoad';
        b.eff = 0;
        continue;
      }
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
      if (def.produces) mult *= this.prodMult(b.type);
      if (def.sells) {
        if (lighthouse) mult *= 1.5;
        sellCap += def.sells * mult * this.sellMult;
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

    // Harbors ship the most valuable selected goods first.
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
      version: 2,
      seed: this.seed,
      stage: this.stage,
      res: { ...this.res },
      sell: { ...this.sell },
      pop: this.pop,
      techs: [...this.techs],
      buildings: this.buildings.map((b) => ({ type: b.type, x: b.x, y: b.y })),
      roads: [...this.roads],
      cleared: [...this.cleared],
      inlets: [...this.inlets],
      savedAt: Date.now(),
    };
  }
}
