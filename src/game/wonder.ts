// The Great Temple, the island's last work: five phases, each paid for with goods of many trades and raised by its builders over time.
import { WONDER, type Cost } from './defs';
import type { Game } from './game';
import type { Building, GameEvent } from './types';

/** How far a temple has come. Kept on its building. */
export interface WonderState {
  /** Phases finished. */
  phase: number;
  /** Seconds of work left in the phase under way; 0 while the builders wait for the next one to be paid for. */
  left: number;
}

const PHASES = WONDER.phases.length;
/** A phase all but done while the player was away waits here for them to see it finished. */
const LAST_MOMENT = 0.01;

/** Nothing to do on the site: it takes no workers. */
export const isResting = (b: Building) => !!b.wonder && b.wonder.left <= 0;
/** Once work has begun the site is sacred: it cannot be torn down. */
export const isSacred = (b: Building) => !!b.wonder && (b.wonder.phase > 0 || b.wonder.left > 0);
export const isFinished = (b: Building) => b.wonder?.phase === PHASES;

export class Wonder {
  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {}

  /** The temple, once its site is marked out. */
  get building(): (Building & { wonder: WonderState }) | null {
    return (this.game.buildings.find((b) => b.wonder) as (Building & { wonder: WonderState }) | undefined) ?? null;
  }
  get finished() {
    const b = this.building;
    return !!b && isFinished(b);
  }
  /** The phase under way or waiting to be paid for. */
  get phase() {
    const b = this.building;
    return b && !isFinished(b) ? WONDER.phases[b.wonder.phase] : null;
  }
  /** What the next phase costs, while the builders wait for it. */
  get cost(): Cost | null {
    const b = this.building;
    return b && isResting(b) ? (this.phase?.cost ?? null) : null;
  }
  /** Share of the phase under way that is done (0-1). */
  get progress() {
    const b = this.building;
    return b && !isResting(b) ? 1 - b.wonder.left / this.phase!.seconds : 0;
  }

  /** Pays for the next phase and sets the builders to work. */
  begin(): boolean {
    const { building, cost, game } = this;
    if (!building || !cost || !game.canAfford(cost)) return false;
    game.pay(cost);
    building.wonder.left = this.phase!.seconds;
    game.undo.forget(building);
    return true;
  }

  /** The builders work on, whether or not the player is there; but a phase is finished only under their eyes (see `tick`). */
  work(dt: number) {
    const b = this.building;
    if (b && !isResting(b) && b.status === 'ok') b.wonder.left = Math.max(LAST_MOMENT, b.wonder.left - dt * b.eff * this.game.bonuses.wonderSpeed);
  }

  tick() {
    const b = this.building;
    if (!b || isResting(b) || b.wonder.left > LAST_MOMENT) return;
    const { name } = this.phase!;
    b.wonder.left = 0;
    b.wonder.phase++;
    this.game.mapRevision++;
    this.notify({ type: 'wonder', building: b });
    if (isFinished(b)) this.game.victory.win('wonder');
    else this.notify({ type: 'toast', text: `${name}: done. The builders of the Great Temple are ready for the next work.`, kind: 'good' });
  }
}
