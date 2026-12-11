// Trade: the ports the harbors deal with, the player's standing order for each good, and each step's selling and buying.
import { PARTNERS, PARTNER_IDS, RESOURCE_IDS, RESOURCES, TRADE, type Cost, type OrderMode, type PartnerId, type ResourceId } from './defs';
import { canAfford, pay, type Town } from './town';
import { costEntries, type GameEvent } from './types';

/** What harbors do with one good: sell the stock above the limit, or buy until the stock reaches it. */
export interface Order {
  mode: OrderMode;
  limit: number;
}

export interface TradeSave {
  orders: Partial<Record<ResourceId, Order>>;
  open: PartnerId[];
}

/** The best deal open for one good: with whom, and drachmae per unit. */
export interface Deal {
  partner: PartnerId;
  price: number;
}

type Flow = Record<ResourceId, number>;

/** A good the player can trade at all. */
export const tradable = (r: ResourceId) => RESOURCES[r].price > 0;
export const TRADED = RESOURCE_IDS.filter(tradable);

const holdOrder = (): Order => ({ mode: 'hold', limit: TRADE.sellLimit });

/** Price a partner pays for a good, as a multiple of its value; undefined if it does not buy it. */
function buyMult(p: PartnerId, r: ResourceId) {
  const buys = PARTNERS[p].buys;
  return buys[r] ?? buys['*'];
}

export class Trade {
  readonly orders = Object.fromEntries(RESOURCE_IDS.map((r) => [r, holdOrder()])) as Record<ResourceId, Order>;
  /** Routes the player has opened: the free ones are open from the start. */
  readonly open = new Set<PartnerId>(PARTNER_IDS.filter((p) => !costEntries(PARTNERS[p].cost).length));
  /** Goods a second all harbors can ship, as of the last step. */
  capacity = 0;
  /** Goods a second the harbors actually shipped in the last step. */
  shipped = 0;

  constructor(
    private game: Town,
    private emit: (e: GameEvent) => void,
  ) {}

  /** Best price an open partner pays for a good. */
  bestSale(r: ResourceId): Deal | null {
    return this.best((p) => this.salePrice(p, r), (a, b) => a > b);
  }
  /** Cheapest price an open partner asks for a good. */
  bestPurchase(r: ResourceId): Deal | null {
    return this.best((p) => this.purchasePrice(p, r), (a, b) => a < b);
  }
  private best(price: (p: PartnerId) => number | undefined, better: (a: number, b: number) => boolean) {
    let deal: Deal | null = null;
    for (const p of this.open) {
      const v = price(p);
      if (v !== undefined && (!deal || better(v, deal.price))) deal = { partner: p, price: v };
    }
    return deal;
  }

  /** Drachmae a partner pays for one unit, or asks for it; undefined when it does not deal in it that way. */
  salePrice(p: PartnerId, r: ResourceId) {
    const m = buyMult(p, r);
    return m === undefined ? undefined : m * this.game.bonuses.price(r);
  }
  purchasePrice(p: PartnerId, r: ResourceId) {
    const m = PARTNERS[p].sells[r];
    return m === undefined ? undefined : m * this.game.bonuses.price(r) * this.game.bonuses.buyPriceMult;
  }

  // ---------- orders ----------

  setMode(r: ResourceId, mode: OrderMode) {
    const o = this.orders[r];
    if (o.mode === mode) return;
    o.mode = mode;
    o.limit = mode === 'buy' ? TRADE.buyLimit : TRADE.sellLimit;
  }
  /** Hold, sell, buy (when an open partner sells the good), and back to hold. */
  cycle(r: ResourceId) {
    const mode = this.orders[r].mode;
    const next: OrderMode = mode === 'hold' ? 'sell' : mode === 'sell' && this.bestPurchase(r) ? 'buy' : 'hold';
    this.setMode(r, next);
  }
  /** Step an order's stock limit up or down the list of round numbers. */
  stepLimit(r: ResourceId, dir: 1 | -1) {
    const o = this.orders[r];
    const steps = TRADE.limits;
    const next = dir > 0 ? steps.find((v) => v > o.limit) : [...steps].reverse().find((v) => v < o.limit);
    if (next !== undefined) o.limit = next;
  }
  /** A harbor has this good to carry off for sale. */
  shipping(r: ResourceId) {
    const o = this.orders[r];
    return o.mode === 'sell' && this.game.res[r] >= o.limit + 1;
  }

  // ---------- routes ----------

  routeCost(p: PartnerId): Cost {
    const k = this.game.bonuses.routeCostMult;
    return Object.fromEntries(costEntries(PARTNERS[p].cost).map(([r, v]) => [r, Math.round(v * k)]));
  }
  canOpen(p: PartnerId) {
    return !this.open.has(p) && this.game.stage >= PARTNERS[p].stage;
  }
  openRoute(p: PartnerId) {
    const cost = this.routeCost(p);
    if (!this.canOpen(p) || !canAfford(this.game, cost)) return false;
    pay(this.game, cost);
    this.open.add(p);
    this.emit({ type: 'toast', text: `Trade route to ${PARTNERS[p].name} opened. ${PARTNERS[p].desc}`, kind: 'good' });
    return true;
  }

  // ---------- simulation ----------

  /** Harbors ship up to `budget` goods this step, the most valuable deals first. */
  step(budget: number, dt: number, flow: Flow) {
    this.capacity = budget / dt;
    const start = budget;
    for (const t of this.deals()) {
      if (budget <= 0) break;
      const moved = t.mode === 'sell' ? this.sell(t.r, t.price, budget) : this.buy(t.r, t.price, budget);
      if (moved <= 0) continue;
      budget -= moved;
      const sign = t.mode === 'sell' ? -1 : 1;
      flow[t.r] += (sign * moved) / dt;
      flow.gold -= (sign * moved * t.price) / dt;
    }
    this.shipped = (start - budget) / dt;
  }
  private deals() {
    const list: { r: ResourceId; mode: OrderMode; price: number }[] = [];
    for (const r of TRADED) {
      const mode = this.orders[r].mode;
      const deal = mode === 'sell' ? this.bestSale(r) : mode === 'buy' ? this.bestPurchase(r) : null;
      if (deal) list.push({ r, mode, price: deal.price });
    }
    return list.sort((a, b) => b.price - a.price);
  }
  private sell(r: ResourceId, price: number, budget: number) {
    const res = this.game.res;
    const amt = Math.min(budget, res[r] - this.orders[r].limit);
    if (amt <= 0) return 0;
    res[r] -= amt;
    res.gold += amt * price;
    return amt;
  }
  private buy(r: ResourceId, price: number, budget: number) {
    const res = this.game.res;
    const amt = Math.min(budget, this.orders[r].limit - res[r], res.gold / price);
    if (amt <= 0) return 0;
    res[r] += amt;
    res.gold -= amt * price;
    return amt;
  }

  // ---------- saving ----------

  /** Older saves only marked goods for sale: they become sell orders that keep nothing back. */
  load(save: TradeSave | undefined, sell: Partial<Record<ResourceId, boolean>> | undefined) {
    for (const p of save?.open ?? []) if (PARTNERS[p]) this.open.add(p);
    for (const r of TRADED) {
      const o = save?.orders[r];
      if (o) Object.assign(this.orders[r], o);
      else if (sell?.[r]) this.setMode(r, 'sell');
    }
  }
  toSave(): TradeSave {
    const orders: TradeSave['orders'] = {};
    for (const r of TRADED) if (this.orders[r].mode !== 'hold') orders[r] = { ...this.orders[r] };
    return { orders, open: [...this.open] };
  }
}
