// Feasts: bread, wine and oil for the whole town, held at a theatre. For a while every cottage is happy and every building makes more; then the town rests.
import { FEAST, type Cost } from './defs';
import type { Game } from './game';
import { costEntries, type GameEvent } from './types';

export interface FeastSave {
  left: number;
  rest: number;
}

export class Feasts {
  /** Seconds the feast goes on, and seconds before the next one may be held. */
  left = 0;
  rest = 0;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {}

  get on() {
    return this.left > 0;
  }

  /** Seconds the next one will go on. */
  get lasts() {
    return FEAST.lasts * this.game.bonuses.feastLastsMult;
  }

  /** Enough for every citizen: a larger town eats and drinks more. */
  get cost(): Cost {
    const guests = Math.max(FEAST.minGuests, Math.floor(this.game.pop));
    const out: Cost = {};
    for (const [r, v] of costEntries(FEAST.perGuest)) out[r] = Math.ceil(v * guests);
    return out;
  }

  /** Whether a theatre is at work to hold it in. */
  get venue() {
    return this.game.buildings.some((b) => b.type === 'theater' && b.status === 'ok');
  }

  hold(): boolean {
    const { cost, game } = this;
    if (this.on || this.rest > 0 || !this.venue || !game.canAfford(cost)) return false;
    game.pay(cost);
    this.left = this.lasts;
    this.notify({ type: 'feast', what: 'begun' });
    this.notify({ type: 'toast', text: `A feast! Everyone is happy, and all buildings produce ${Math.round((FEAST.prodMult - 1) * 100)}% more while it lasts.`, kind: 'good' });
    return true;
  }

  tick(dt: number) {
    if (!this.on) {
      this.rest = Math.max(0, this.rest - dt);
      return;
    }
    this.left = Math.max(0, this.left - dt);
    if (this.on) return;
    this.rest = FEAST.rest * this.game.bonuses.feastRestMult;
    this.notify({ type: 'feast', what: 'over' });
    this.notify({ type: 'toast', text: 'The feast is over: back to work, with a song still in the head.', kind: 'info' });
  }

  load(save: FeastSave | undefined) {
    this.left = save?.left ?? 0;
    this.rest = save?.rest ?? 0;
  }
  toSave(): FeastSave | undefined {
    return this.on || this.rest > 0 ? { left: this.left, rest: this.rest } : undefined;
  }
}
