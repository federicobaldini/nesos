// A rival's governor: what its town builds next and where, what its harbors sell or buy, when it grows a stage and
// what it researches. It plays by the player's rules: everything is paid for with goods it made, gathered by hand or bought.
import {
  BUILDINGS,
  EDIBLES,
  FOOD_PER_POP,
  MAX_ADJACENT_NODES,
  NODES,
  PARTNERS,
  PARTNER_IDS,
  RESOURCE_IDS,
  RESOURCES,
  RIVAL,
  RIVAL_AI,
  TECHS,
  type BuildingId,
  type Cost,
  type NodeType,
  type ResourceId,
  type TechDef,
} from './defs';
import { difficulty } from './difficulty';
import { findSite, type SiteScore } from './rivalSites';
import type { Rival } from './rivals';
import { barracksMen, canAfford, costOf, countOf, foodStock, popCap, stageCost, techState } from './town';
import { TRADED } from './trade';
import { costEntries, tileCoords } from './types';

const BUILDABLE = (Object.keys(BUILDINGS) as BuildingId[]).filter((t) => BUILDINGS[t].buildable);
/** Building types that make each good. */
const MAKERS = Object.fromEntries(RESOURCE_IDS.map((r) => [r, BUILDABLE.filter((t) => (BUILDINGS[t].produces?.[r] ?? 0) > 0)])) as Record<ResourceId, BuildingId[]>;
const FOOD_MAKERS: BuildingId[] = ['fishery', 'orchard'];
const DECOR = BUILDABLE.filter((t) => BUILDINGS[t].decor);
const HAND_NODES: NodeType[] = ['tree', 'rock', 'bush'];
/** Technologies that help a rival's own town; the others (the Sanctuary, the player's wars) it researches last. */
const USEFUL = new Set(['click', 'production', 'allProduction', 'byproduct', 'companions', 'sandFarms', 'happyOutput', 'mood', 'sell', 'buyPrice', 'routeCost', 'buildCost', 'foodUse', 'growth', 'housing', 'haulFree', 'transport', 'price', 'soldierStrength']);

type Placed = 'built' | 'saving' | 'nosite';

function add(to: Cost, c: Cost) {
  for (const [r, v] of costEntries(c)) to[r] = (to[r] ?? 0) + v;
  return to;
}

export class RivalGovernor {
  private wait = 0;
  private clicks = 0;
  private time = 0;
  /** What it means to have in store: its reserves, what it is saving for and the price of its next stage or discovery. */
  private goal: Cost = {};
  /** The next building it is saving up for, with the roads to it. */
  private saving: Cost = {};
  /** When it last put up a maker of each good: it lets one get going before it builds another. */
  private madeAt = new Map<ResourceId | 'store', number>();

  constructor(private r: Rival) {}

  private get town() {
    return this.r.town;
  }

  /** One step; returns true when the town grew a stage. */
  tick(dt: number, cap: number) {
    this.time += dt;
    this.gather(dt);
    if ((this.wait -= dt) > 0) return false;
    this.wait = RIVAL_AI.thinkTime;
    const growing = this.town.stage < cap && !!stageCost(this.town);
    if (growing && this.town.upgrade()) {
      this.saving = {};
      return true;
    }
    const keep = add(add(this.reserve(), this.saving), growing ? stageCost(this.town)! : {});
    const tech = growing ? null : this.nextTech();
    this.goal = add({ ...keep }, tech?.cost ?? {});
    this.setOrders();
    if (this.build()) return false;
    if (tech && this.spare(tech.cost, keep)) this.town.research(tech.id);
    this.openRoute(keep);
    return false;
  }

  // ---------- goods ----------
  private reserve(): Cost {
    const out: Cost = {};
    for (const [r, v] of costEntries(RIVAL_AI.reserve)) if ((RESOURCES[r].stage ?? 0) <= this.town.stage) out[r] = v;
    return out;
  }
  /** It can pay `cost` and still keep `keep`. */
  private spare(cost: Cost, keep: Cost) {
    return costEntries(cost).every(([r, v]) => this.town.res[r] - v >= (keep[r] ?? 0));
  }
  /** Goods it keeps besides its goal: food for its people, and inputs for its workshops. */
  private buffer(r: ResourceId) {
    const t = this.town;
    if (RESOURCES[r].edible) return t.pop * FOOD_PER_POP * RIVAL_AI.foodSeconds;
    return t.buildings.some((b) => BUILDINGS[b.type].consumes?.[r]) ? RIVAL_AI.inputStock : 0;
  }
  /** Harbors sell what is beyond the goal, and buy what it needs but cannot make. */
  private setOrders() {
    const t = this.town;
    for (const r of TRADED) {
      const need = (this.goal[r] ?? 0) + this.buffer(r);
      const have = t.res[r];
      const mode = have > need + RIVAL_AI.sellMargin ? 'sell' : have < need && !this.canMake(r) && t.trade.bestPurchase(r) ? 'buy' : 'hold';
      Object.assign(t.trade.orders[r], { mode, limit: need });
    }
  }
  /** Opens a trade route to a port selling a good it needs but cannot make, once it can spare the price. */
  private openRoute(keep: Cost) {
    const t = this.town;
    const wanted = (p: (typeof PARTNER_IDS)[number]) => costEntries(PARTNERS[p].sells).some(([r]) => (this.goal[r] ?? 0) > t.res[r] && !this.canMake(r));
    const p = PARTNER_IDS.find((id) => t.trade.canOpen(id) && wanted(id));
    if (p && this.spare(t.trade.routeCost(p), keep)) t.trade.openRoute(p);
  }
  private canMake(r: ResourceId) {
    const t = this.town;
    return t.buildings.some((b) => BUILDINGS[b.type].produces?.[r]) || MAKERS[r].some((type) => BUILDINGS[type].stage <= t.stage && this.mayStand(type));
  }
  /** Whether its island has what a building needs beside it. */
  private mayStand(type: BuildingId) {
    const node = BUILDINGS[type].needsAdjacent;
    return !node || this.r.nodes().some((t) => t.node === node);
  }

  /** Gathering by hand, as the player clicks, while the island is young. */
  private gather(dt: number) {
    if (this.town.stage >= RIVAL_AI.handStages) return;
    this.clicks += dt * RIVAL_AI.clicks;
    for (; this.clicks >= 1; this.clicks--) {
      const node = this.handNode();
      if (node) this.town.gather(node);
    }
  }
  /** The tree, rock or bush whose good it lacks most. */
  private handNode(): NodeType | null {
    const t = this.town;
    const lack = (n: NodeType) => (n === 'bush' ? this.buffer('figs') - foodStock(t) : (this.goal[NODES[n].gives] ?? 0) - t.res[NODES[n].gives]);
    const present = HAND_NODES.filter((n) => this.r.nodes().some((tile) => tile.node === n));
    return present.reduce<NodeType | null>((best, n) => (best === null || lack(n) > lack(best) ? n : best), null);
  }

  // ---------- building ----------
  private build() {
    for (const type of this.wants()) {
      const placed = this.place(type);
      if (placed === 'saving') return this.unblock();
      if (placed === 'built') return true;
    }
    return false;
  }

  /** Saving for something it has no way to pay for (a good nobody makes yet): it builds a maker of that good first. */
  private unblock() {
    const t = this.town;
    for (const [r, v] of costEntries(this.saving)) {
      if (t.res[r] >= v || t.rates[r] > RIVAL_AI.flowing) continue;
      const m = this.maker(r, 0);
      if (m) return this.place(m) === 'built';
    }
    return false;
  }

  /** What it would build, most pressing first. */
  private *wants(): Generator<BuildingId> {
    const t = this.town;
    if (this.foodShort()) yield* [...FOOD_MAKERS].sort((a, b) => countOf(t, a) - countOf(t, b));
    if (t.workersFree < 1) {
      if (t.pop >= popCap(t) - 1) yield 'house';
      return;
    }
    yield* this.army();
    for (const r of this.shortages()) {
      const m = this.maker(r, 0);
      if (m) yield m;
    }
    const stores = countOf(t, 'storehouse') * RIVAL_AI.storeEvery < t.buildings.length;
    if (stores && this.farHauls().length >= RIVAL_AI.farBuildings && !this.settling('store')) yield 'storehouse';
    if (DECOR.reduce((n, d) => n + countOf(t, d), 0) * RIVAL_AI.decorEvery < t.buildings.length)
      yield* DECOR.filter((d) => BUILDINGS[d].stage <= t.stage).sort((a, b) => countOf(t, a) - countOf(t, b));
  }

  /** Food made each second falls short of what a full town eats, with a margin to grow on. */
  private foodShort() {
    const t = this.town;
    if (EDIBLES.some((r) => this.settling(r))) return false;
    let made = 0;
    for (const b of t.buildings) for (const r of EDIBLES) made += (BUILDINGS[b.type].produces?.[r] ?? 0) * b.eff;
    return made < popCap(t) * FOOD_PER_POP * t.bonuses.foodUseMult + RIVAL_AI.foodSurplus;
  }

  /** Barracks for the army its stage calls for, and bread to feed the hoplites. */
  private *army(): Generator<BuildingId> {
    const t = this.town;
    if (t.stage < BUILDINGS.barracks.stage) return;
    if (barracksMen(t).places >= Math.round(RIVAL.army[t.stage] * difficulty.spec.garrison)) return;
    if (t.rates.bread <= 0 && t.res.bread < RIVAL_AI.inputStock) {
      const bread = this.maker('bread', 0);
      if (bread) yield bread;
    }
    yield 'barracks';
  }

  /** Goods of the goal it will not have soon at the pace it makes them, the furthest off first. */
  private shortages(): ResourceId[] {
    const t = this.town;
    const eta = ([r, v]: [ResourceId, number]) => (v <= t.res[r] ? 0 : t.rates[r] > RIVAL_AI.flowing ? (v - t.res[r]) / t.rates[r] : Infinity);
    return costEntries(this.goal)
      .map((e) => ({ r: e[0], eta: eta(e) }))
      .filter((s) => s.eta > RIVAL_AI.horizon)
      .sort((a, b) => b.eta - a.eta)
      .map((s) => s.r);
  }

  private settling(key: ResourceId | 'store') {
    const at = this.madeAt.get(key);
    return at !== undefined && this.time - at < RIVAL_AI.settleTime;
  }

  /** The building to put up to make more of a good: a maker of what it lacks first if it would starve. */
  private maker(r: ResourceId, depth: number): BuildingId | null {
    if (depth > RIVAL_AI.chainDepth) return null;
    if (r === 'gold') return this.goldMaker(depth);
    if (this.settling(r)) return null;
    const t = this.town;
    const options = MAKERS[r].filter((type) => {
      const def = BUILDINGS[type];
      return def.stage <= t.stage && this.mayStand(type) && !(def.maxCount && countOf(t, type) >= def.maxCount);
    });
    if (!options.length) return null;
    const type = options.reduce((a, b) => (countOf(t, b) < countOf(t, a) ? b : a));
    for (const [input, use] of costEntries(BUILDINGS[type].consumes ?? {})) {
      if (t.rates[input] >= use || t.res[input] >= RIVAL_AI.inputStock || !this.canMake(input)) continue;
      return this.maker(input, depth + 1);
    }
    return type;
  }

  /** Drachmae come from selling: a harbor, another when they are all busy, or more of the dearest good it can make. */
  private goldMaker(depth: number): BuildingId | null {
    const t = this.town;
    if (!countOf(t, 'harbor')) return 'harbor';
    if (this.settling('gold')) return null;
    if (t.trade.shipped >= t.trade.capacity * RIVAL_AI.busyHarbors) return 'harbor';
    const goods = TRADED.filter((g) => this.canMake(g)).sort((a, b) => t.bonuses.price(b) - t.bonuses.price(a));
    for (const g of goods) {
      const m = this.maker(g, depth + 1);
      if (m) return m;
    }
    return null;
  }

  /** Buildings whose goods walk further than the free haul to a depot. */
  private farHauls() {
    const free = this.town.bonuses.haulFreeTiles;
    return this.town.buildings.filter((b) => b.haul > free);
  }

  /** Puts a building up on its best site, clearing it and paving the streets to it; or saves up for it. */
  private place(type: BuildingId): Placed {
    const t = this.town;
    const site = findSite(this.r, type, this.scorer(type));
    if (!site) return 'nosite';
    const cost = costOf(t, type);
    for (let i = 0; i < site.roads.length; i++) add(cost, t.boons.roadCost);
    if (!canAfford(t, cost)) {
      this.saving = cost;
      return 'saving';
    }
    for (const i of site.roads) {
      this.r.clearNode(...tileCoords(i));
      t.placeRoad(...tileCoords(i));
    }
    this.r.clearNode(site.x, site.y);
    t.build(type, site.x, site.y);
    this.saving = {};
    for (const [r] of costEntries(BUILDINGS[type].produces ?? {})) this.madeAt.set(r, this.time);
    if (type === 'harbor') this.madeAt.set('gold', this.time);
    if (type === 'storehouse') this.madeAt.set('store', this.time);
    return 'built';
  }

  /** Near the agora and the streets already paved; makers of raw goods by their trees, rocks or veins; stores among far buildings. */
  private scorer(type: BuildingId): SiteScore {
    const { x: cx, y: cy } = this.r;
    const roads = (n: number) => n * RIVAL_AI.roadWeight;
    const node = BUILDINGS[type].needsAdjacent;
    if (node) return (x, y, n) => Math.hypot(x - cx, y - cy) + roads(n) - Math.min(MAX_ADJACENT_NODES, this.town.adjacentNodes(x, y, node)) * RIVAL_AI.nodeWeight;
    if (type === 'storehouse') {
      const far = this.farHauls();
      const [fx, fy] = far.reduce(([sx, sy], b) => [sx + b.x / far.length, sy + b.y / far.length], [0, 0]);
      return (x, y, n) => Math.hypot(x - fx, y - fy) + roads(n);
    }
    return (x, y, n) => Math.hypot(x - cx, y - cy) + roads(n);
  }

  // ---------- technologies ----------
  /** The cheapest discovery open to it, those that help its own town first. */
  private nextTech(): TechDef | null {
    const t = this.town;
    const worth = (d: TechDef) => costEntries(d.cost).reduce((n, [r, v]) => n + v * Math.max(1, RESOURCES[r].price), 0);
    const useful = (d: TechDef) => (d.effects.some((e) => USEFUL.has(e.kind)) ? 0 : 1);
    const open = TECHS.filter((d) => techState(t, d.id) === 'available');
    return open.sort((a, b) => useful(a) - useful(b) || worth(a) - worth(b))[0] ?? null;
  }
}
