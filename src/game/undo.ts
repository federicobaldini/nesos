// Undoing a building just placed: for a few seconds it can be taken back for everything it cost.
import { UNDO_SECONDS, type Cost } from './defs';
import type { Game } from './game';
import type { Building } from './types';

interface Placement {
  building: Building;
  /** What was paid for it. */
  paid: Cost;
  /** Seconds left to change one's mind. */
  left: number;
}

export class BuildUndo {
  /** Buildings placed in the last seconds, the newest last. */
  private recent: Placement[] = [];

  constructor(private game: Game) {}

  record(building: Building, paid: Cost) {
    this.recent.push({ building, paid, left: UNDO_SECONDS });
  }

  /** A building work has gone into can no longer be taken back. */
  forget(b: Building) {
    this.recent = this.recent.filter((p) => p.building !== b);
  }

  /** The placement an undo would take back now, if any. */
  get last(): Readonly<Placement> | undefined {
    return this.recent.at(-1);
  }

  /** Counts the player's own seconds, not the island's: the time to react is the same at any game speed. */
  tick(seconds: number) {
    if (!this.recent.length) return;
    for (const p of this.recent) p.left -= seconds;
    // one demolished, burned or lost to the sea meanwhile is gone for good
    this.recent = this.recent.filter((p) => p.left > 0 && this.stands(p.building));
  }

  /** Takes back the last building placed, refunding it in full; returns it, or null if there is nothing to undo. */
  undo(): Building | null {
    const p = this.recent.pop();
    if (!p || !this.stands(p.building)) return null;
    this.game.removeBuilding(p.building);
    this.game.refund(p.paid);
    return p.building;
  }

  private stands(b: Building) {
    return this.game.buildingAt(b.x, b.y) === b;
  }
}
