// Life on the roads: idle citizens strolling near depots and carriers hauling goods between buildings.
import { BUILDINGS, RESOURCES, RESOURCE_IDS, type BuildingDef, type ResourceId } from '../game/defs';
import type { Game } from '../game/game';
import type { Building } from '../game/types';
import { SIZE } from '../game/island';
import { iconImage } from '../ui/icons';
import { drawCarrier } from './art/people';
import { tileCoords } from '../game/types';
import type { PeopleSprites } from './sprites';
import { LAND_H, clamp, iso, type DrawItem, type Scene } from './view';

/** A citizen strolling along the road network. */
interface Walker {
  from: number;
  to: number;
  start: number;
  dur: number;
  variant: number;
}

/** Someone hauling goods between a building and a depot along the roads. */
interface Carrier {
  /** Tile indices: the first and last are buildings, the rest road. */
  path: number[];
  start: number;
  /** Seconds per tile. */
  pace: number;
  res: ResourceId;
  tier: number;
  variant: number;
}

/** Idle citizens only stroll this many road tiles away from a depot. */
const STROLL_RANGE = 5;
const MAX_STROLLERS = 20;
/** At a feast this share of the town dances in the streets, at most so many, working or not. */
const DANCERS = { share: 0.25, most: 36 };
/** Carriers on the roads at once: a few more as the population grows. */
const carrierCap = (pop: number) => Math.min(18, 4 + Math.floor(pop / 5));
/** Longest route (in tiles) a carrier takes. */
const MAX_TRIP = 40;
/** Seconds between trips of a building working at full speed. */
const TRIP_EVERY = 30;
/** Seconds per tile for each transport tier. */
const TIER_PACE = [1.4, 1.25, 1.5, 0.9];
/** Share of carriers that deliver straight to a user of the good instead of a depot. */
const DIRECT_SHARE = 0.6;

const DIRS4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const pickOne = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const randomVariant = () => Math.floor(Math.random() * 1000);

/**
 * Most goods still travel on foot: animals and carts take only a share of the trips
 * (a bit more on long hauls), split among the vehicles researched so far.
 */
function carrierTier(best: number, tiles: number) {
  if (best === 0) return 0;
  const share = Math.min(0.4, 0.12 + 0.06 * best + tiles * 0.005);
  if (Math.random() >= share) return 0;
  return Math.random() < 0.6 ? best : 1 + Math.floor(Math.random() * best);
}

export class Traffic {
  private walkers: Walker[] = [];
  private carriers: Carrier[] = [];
  /** When each producing building sends out its next carrier. */
  private nextTrip = new Map<number, number>();

  constructor(
    private s: Scene,
    private people: PeopleSprites,
  ) {}

  /** Advance everyone on the roads and return them as depth-sorted draw items. */
  items(t: number): (DrawItem & { px: number; py: number })[] {
    this.updateWalkers(t);
    this.updateCarriers(t);
    return [...this.walkers.map((w) => this.walkerItem(w, t)), ...this.carriers.map((c) => this.carrierItem(c, t))];
  }

  private walkerItem(w: Walker, t: number) {
    const k = clamp((t - w.start) / w.dur, 0, 1);
    const [fx, fy] = tileCoords(w.from);
    const [tx, ty] = tileCoords(w.to);
    const wx = fx + (tx - fx) * k;
    const wy = fy + (ty - fy) * k;
    const p = iso(wx, wy);
    // keep to one side of the road so people don't overlap head-on
    const side = (w.variant % 2 ? 1 : -1) * 4;
    return { d: wx + wy + 0.2, x: wx, px: p.x, py: p.y - LAND_H, fn: () => this.people.draw(this.s.ctx, p.x + side, p.y - LAND_H + 2, t, w.variant, this.s.game.feasts.on ? 'dance' : 'walk', this.s.cam.zoom * this.s.dpr) };
  }

  private carrierItem(c: Carrier, t: number) {
    const k = (t - c.start) / c.pace;
    const seg = Math.min(c.path.length - 2, Math.floor(k));
    const f = clamp(k - seg, 0, 1);
    const [ax, ay] = tileCoords(c.path[seg]);
    const [bx, by] = tileCoords(c.path[seg + 1]);
    // the first and last half tiles are inside the buildings: start and stop at their door
    const lo = seg === 0 ? 0.45 : 0;
    const hi = seg === c.path.length - 2 ? 0.55 : 1;
    const kk = lo + (hi - lo) * f;
    const wx = ax + (bx - ax) * kk;
    const wy = ay + (by - ay) * kk;
    const p = iso(wx, wy);
    const flip = bx - ax - (by - ay) < 0;
    const side = (c.variant % 2 ? 1 : -1) * 3;
    const img = iconImage(c.res);
    return {
      d: wx + wy + 0.25,
      x: wx,
      px: p.x,
      py: p.y - LAND_H,
      fn: () => drawCarrier(this.s.ctx, p.x + side, p.y - LAND_H + 2, t, c.tier, c.variant, flip, img.complete ? img : null),
    };
  }

  /** Send carriers from working buildings to their depot (and back with inputs), paced by output. */
  private updateCarriers(t: number) {
    const { game } = this.s;
    this.carriers = this.carriers.filter((c) => t < c.start + c.pace * (c.path.length - 1));
    const cap = carrierCap(game.pop);
    const working = game.buildings.filter((b) => b.status === 'ok' || b.status === 'noInput');
    for (const b of game.buildings) {
      if (!this.tripDue(b, t) || this.carriers.length >= cap) continue;
      const trip = this.planTrip(game, b, working);
      if (!trip || trip.path.length < 2 || trip.path.length > MAX_TRIP) continue;
      const how = carrierTier(game.bonuses.transportTier, trip.path.length);
      const pace = TIER_PACE[how] * (0.9 + Math.random() * 0.2);
      this.carriers.push({ ...trip, start: t, pace, tier: how, variant: randomVariant() });
    }
  }

  /** Whether a building sends out a carrier now; also schedules its next trip. */
  private tripDue(b: Building, t: number) {
    const def = BUILDINGS[b.type];
    if (def.depot || b.status !== 'ok' || b.eff <= 0 || !(def.produces || def.sells)) {
      this.nextTrip.delete(b.id);
      return false;
    }
    const every = (TRIP_EVERY / Math.max(0.5, Math.min(2, b.eff))) * (0.75 + Math.random() * 0.5);
    const due = this.nextTrip.get(b.id);
    if (due === undefined) {
      this.nextTrip.set(b.id, t + Math.random() * every);
      return false;
    }
    if (t < due) return false;
    this.nextTrip.set(b.id, t + every);
    return true;
  }

  private planTrip(game: Game, b: Building, working: Building[]): { path: number[]; res: ResourceId } | null {
    const def = BUILDINGS[b.type];
    const here = b.y * SIZE + b.x;
    if (def.sells) {
      // the harbor fetches its most valuable good for sale from a depot
      const res = RESOURCE_IDS.filter((r) => game.trade.shipping(r)).sort((a, c) => game.bonuses.price(c) - game.bonuses.price(a))[0];
      const road = game.haulPath(b);
      return res && road.length ? { res, path: [here, ...road].reverse() } : null;
    }
    const res = Object.keys(def.produces!)[0] as ResourceId;
    if (RESOURCES[res].intangible) return null;
    // deliver straight to whoever uses it (homes eat, workshops process, harbors sell), else to a depot
    const users = working.filter((o) => o !== b && usesGood(game, BUILDINGS[o.type], res));
    let path = users.length && Math.random() < DIRECT_SHARE ? game.roadPath(b, pickOne(users)) : null;
    if (!path) {
      const road = game.haulPath(b);
      if (road.length) path = [here, ...road];
    }
    return path ? { res, path } : null;
  }

  /** Idle citizens stroll on the roads around the Agora and the storehouses. */
  private updateWalkers(t: number) {
    const { game } = this.s;
    const near = (i: number) => (game.depotDistAt(i) ?? Infinity) <= STROLL_RANGE;
    const roads = [...game.roads].filter(near);
    if (!roads.length) {
      this.walkers = [];
      return;
    }
    const out = game.feasts.on ? Math.min(DANCERS.most, Math.ceil(game.pop * DANCERS.share)) : Math.min(MAX_STROLLERS, game.workersFree);
    const want = Math.min(out, roads.length * 2);
    while (this.walkers.length > want) this.walkers.pop();
    while (this.walkers.length < want) {
      const i = pickOne(roads);
      this.walkers.push({ from: i, to: i, start: t, dur: 0, variant: randomVariant() });
    }
    for (const w of this.walkers) {
      if (t < w.start + w.dur) continue;
      // road removed under their feet: reappear somewhere else
      if (!near(w.to)) w.to = pickOne(roads);
      this.walkOn(w, t, near);
    }
  }

  /** Pick the next road tile, avoiding turning back unless at a dead end. */
  private walkOn(w: Walker, t: number, near: (i: number) => boolean) {
    const [x, y] = tileCoords(w.to);
    const next: number[] = [];
    for (const [dx, dy] of DIRS4) {
      const i = (y + dy) * SIZE + x + dx;
      if (this.s.game.isConnectedRoad(x + dx, y + dy) && near(i)) next.push(i);
    }
    const forward = next.filter((n) => n !== w.from);
    const choice = forward.length ? forward : next;
    w.from = w.to;
    w.to = choice.length ? pickOne(choice) : w.to;
    w.start = t + (choice.length ? 0 : 1 + Math.random() * 2);
    w.dur = 1.6 + Math.random() * 0.6;
  }
}

function usesGood(game: Game, def: BuildingDef, r: ResourceId) {
  return (!!RESOURCES[r].edible && !!def.popCap) || !!def.consumes?.[r] || (!!def.sells && game.trade.shipping(r));
}
