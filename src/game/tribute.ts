// Tribute: drachmae the player pays, for a while, to a rival that took the agora.
import { TRIBUTE } from './defs';
import type { Game } from './game';

export interface TributeSave {
  rival: number;
  /** Seconds left to pay. */
  left: number;
}

export class Tribute {
  /** The rival being paid, until the time is up or the player beats it. */
  current: TributeSave | null = null;

  constructor(private game: Game) {}

  impose(rival: number) {
    this.current = { rival, left: TRIBUTE.paidTime };
  }

  tick(dt: number) {
    const t = this.current;
    if (!t) return;
    const { game } = this;
    const rival = game.rivals.list[t.rival];
    const pay = Math.min(game.res.gold, TRIBUTE.paid[game.stage] * dt);
    game.res.gold -= pay;
    rival.town.res.gold += pay;
    t.left -= dt;
    if (t.left <= 0) this.end(`Your tribute to ${rival.name} is paid off.`);
  }

  /** The player no longer pays tribute. */
  end(text: string) {
    if (!this.current) return;
    this.current = null;
    this.game.toast(text, 'good');
  }
}
