// Work by hand: what a click on a tree, rock or bush, or on one of the player's buildings, yields.
import { BUILDINGS, HAND_WORK, NODES, RESOURCES, type BuildingId, type ResourceId } from './defs';
import type { Game } from './game';
import { costEntries, type Building } from './types';

export interface Handwork {
  res: ResourceId;
  amount: number;
}

/** Whether a kind of building makes something hands can make: wisdom, for one, cannot be hurried by clicking. */
export const isHandmade = (type: BuildingId) => costEntries(BUILDINGS[type].produces ?? {}).some(([r]) => !RESOURCES[r].intangible);

export class Hands {
  /**
   * How rested the player's hands are (0-1). One pair of hands serves the whole island, so clicking fast,
   * or on many buildings in turn, spreads the same work over more clicks instead of adding to it.
   */
  private rested = 1;

  constructor(private game: Game) {}

  tick(dt: number) {
    this.rested = Math.min(1, this.rested + dt / HAND_WORK.restSeconds);
  }

  /** Gathers from the node on a tile: now and then a lucky find. */
  gather(x: number, y: number): Handwork | null {
    const { game } = this;
    const t = game.tileAt(x, y);
    if (!t?.node || !game.isActive(x, y)) return null;
    const res = NODES[t.node].gives;
    const amount = game.boons.clickAmount(game.bonuses.clickPower);
    game.res[res] += amount;
    return { res, amount };
  }

  /**
   * Lends a hand in a building at work: a moment more of what its crew is making, using up its inputs in the
   * same proportion. Null when it is idle, short of inputs, or makes nothing hands can make.
   */
  work(b: Building): Handwork | null {
    const { game } = this;
    const def = BUILDINGS[b.type];
    if (!isHandmade(b.type) || b.status !== 'ok' || b.paused || b.assigned === 0 || !game.isLinked(b)) return null;
    const [[res, rate]] = costEntries(def.produces ?? {});
    const seconds = HAND_WORK.seconds * this.rested * b.eff;
    const inputs = costEntries(def.consumes ?? {}).map(([r, n]) => [r, n * seconds] as const);
    if (seconds <= 0 || inputs.some(([r, n]) => game.res[r] < n)) return null;
    this.rested = 0;
    for (const [r, n] of inputs) game.res[r] -= n;
    const amount = rate * seconds;
    game.res[res] += amount;
    return { res, amount };
  }
}
