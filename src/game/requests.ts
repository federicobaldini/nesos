// Requests: now and then a port or the citizens ask for some of a good the island makes, with a reward for delivering it in time. Ignoring one costs nothing.
import { BUILDINGS, CITIZEN_WISHES, PARTNERS, REQUEST, RESOURCES, type PartnerId, type ResourceId } from './defs';
import type { Game } from './game';
import { outputsOf } from './town';
import { costEntries, type GameEvent } from './types';

export interface Request {
  from: PartnerId | 'citizens';
  res: ResourceId;
  amount: number;
  /** Drachmae paid on delivery. */
  gold: number;
  /** What the citizens want it for. */
  why?: string;
  /** Seconds left to deliver. */
  left: number;
}

export interface RequestSave {
  open: Request | null;
  next: number;
  cheer: number;
}

const between = ([lo, hi]: readonly number[]) => lo + Math.random() * (hi - lo);
const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

export class Requests {
  open: Request | null = null;
  /** Seconds before someone asks for something again. */
  private next = between(REQUEST.every);
  /** Seconds the citizens stay happier after one of their wishes came true. */
  cheer = 0;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {}

  tick(dt: number) {
    this.cheer = Math.max(0, this.cheer - dt);
    if (this.open) {
      this.open.left -= dt;
      if (this.open.left <= 0) this.close();
      return;
    }
    if (this.game.stage < REQUEST.fromStage || (this.next -= dt) > 0) return;
    this.open = this.think();
    if (this.open) this.notify({ type: 'request', what: 'asked' });
    else this.next = REQUEST.retry;
  }

  /** Hands the goods over, if there are enough. */
  deliver(): boolean {
    const { open: r, game } = this;
    if (!r || game.res[r.res] < r.amount) return false;
    game.res[r.res] -= r.amount;
    game.res.gold += r.gold;
    if (r.from === 'citizens') this.cheer = REQUEST.cheer.lasts;
    const thanks = r.from === 'citizens' ? 'Your people thank you: they are happier for a while' : `${PARTNERS[r.from].name} thanks you`;
    this.notify({ type: 'request', what: 'met' });
    this.notify({ type: 'toast', text: `${thanks}, and ${r.gold} drachmae are yours.`, kind: 'good' });
    this.close();
    return true;
  }

  /** Waves the request away, with no hard feelings. */
  decline() {
    this.close();
  }

  private close() {
    this.open = null;
    this.next = between(REQUEST.every);
  }

  /** Units a second the island makes of a good, by the pace of its buildings now. */
  private output(r: ResourceId) {
    const { game } = this;
    return game.buildings.reduce((n, b) => n + (b.eff > 0 ? (outputsOf(game, b.type)[r] ?? 0) * b.eff : 0), 0);
  }

  /** A new request for a good the island makes, or null if nobody has one to make. */
  private think(): Request | null {
    const made = new Set(this.game.buildings.flatMap((b) => costEntries(BUILDINGS[b.type].produces ?? {}).map(([r]) => r)));
    const goods = [...made].filter((r) => !RESOURCES[r].intangible && this.output(r) > 0);
    const asks = [...this.portAsks(goods), ...this.citizenAsks(goods)];
    const ask = pick(asks);
    if (!ask) return null;
    const amount = Math.max(REQUEST.least, Math.round((this.output(ask.res) * between(REQUEST.seconds)) / REQUEST.round) * REQUEST.round);
    const gold = Math.round(amount * this.game.bonuses.price(ask.res) * ask.pays * this.game.bonuses.requestPayMult);
    return { from: ask.from, res: ask.res, amount, gold, why: ask.why, left: REQUEST.lasts };
  }

  /** Ports with an open route ask for what they like to buy, and pay above their usual price. */
  private portAsks(goods: ResourceId[]) {
    if (!this.game.buildings.some((b) => b.type === 'harbor' && b.status === 'ok')) return [];
    return [...this.game.trade.open].flatMap((from) =>
      goods.filter((r) => PARTNERS[from].buys[r] ?? PARTNERS[from].buys['*']).map((res) => ({ from, res, pays: (PARTNERS[from].buys[res] ?? PARTNERS[from].buys['*']!) * REQUEST.portPays, why: undefined })),
    );
  }

  private citizenAsks(goods: ResourceId[]) {
    return goods.flatMap((res) => (CITIZEN_WISHES[res] ? [{ from: 'citizens' as const, res, pays: REQUEST.citizensPay, why: CITIZEN_WISHES[res] }] : []));
  }

  load(save: RequestSave | undefined) {
    if (!save) return;
    this.open = save.open && { ...save.open };
    this.next = save.next;
    this.cheer = save.cheer;
  }
  toSave(): RequestSave {
    return { open: this.open && { ...this.open }, next: this.next, cheer: this.cheer };
  }
}
