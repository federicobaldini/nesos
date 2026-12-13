// Winning: the Great Temple finished, or every rival island annexed. Keeps the time played and what the island was like at that moment.
import type { Game } from './game';
import type { GameEvent } from './types';

export type VictoryKind = 'wonder' | 'conquest';

export interface VictoryRecord {
  kind: VictoryKind;
  /** Seconds of play; null for an island from before they were counted. */
  time: number | null;
  pop: number;
}

export interface VictorySave {
  time: number | null;
  won: VictoryRecord[];
}

export class Victory {
  /** Seconds this island has been played; null if it is older than the count. */
  time: number | null = 0;
  /** Each way of winning counts once; the player may go on playing and win the other way too. */
  readonly won: VictoryRecord[] = [];

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {}

  tick(dt: number) {
    if (this.time !== null) this.time += dt;
  }

  win(kind: VictoryKind) {
    if (this.won.some((w) => w.kind === kind)) return;
    const record = { kind, time: this.time, pop: Math.floor(this.game.pop) };
    this.won.push(record);
    this.notify({ type: 'victory', record });
  }

  /** The last rival has been annexed: the whole sea is the player's. */
  checkConquest() {
    const { list, free } = this.game.rivals;
    if (list.length && !free.length) this.win('conquest');
  }

  load(save: VictorySave | undefined) {
    this.time = save ? save.time : null;
    this.won.push(...(save?.won ?? []));
  }
  toSave(): VictorySave {
    return { time: this.time, won: [...this.won] };
  }
}
