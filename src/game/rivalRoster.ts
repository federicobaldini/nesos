// The rival islands together: where their land meets the player's, how far each may grow, which one raids next, and saving them.
import { RIVAL, STAGES } from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import { hash2, islandCentres } from './island';
import { Rival, type RivalSave } from './rivals';
import { DIRS4, tileIndex, type GameEvent } from './types';

const LAST_STAGE = STAGES.length - 1;
/** Seconds a rival's town is stepped by at least: coarser than the player's own steps (as when time away is caught up), and the rivals take turns, so several towns stay cheap. */
const RIVAL_STEP = 0.5;

export class Rivals {
  list: Rival[] = [];
  /** Seconds each rival has yet to be stepped through, and whose turn it is. */
  private pending = new Map<Rival, number>();
  private turn = 0;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
    /** Called when a rival's land changes, so the player's map can take it into account. */
    private onLand: () => void,
    count: number,
  ) {
    this.setCount(count);
  }

  /** Sets how many rival islands there are, each a new town. */
  setCount(count: number) {
    const seed = this.game.seed;
    const names = [...RIVAL.names].sort((a, b) => hash2(a.length, a.charCodeAt(0), seed) - hash2(b.length, b.charCodeAt(0), seed));
    const centres = islandCentres(seed).slice(1);
    const world = { isGround: (x: number, y: number) => this.game.isGround(x, y), touchesSea: (x: number, y: number) => this.game.touchesSea(x, y) };
    const output = () => difficulty.spec.output * this.game.bonuses.rivalOutputMult;
    this.pending.clear();
    this.list = RIVAL.colors.slice(0, count).map((color, i) => new Rival(i, names[i], color, centres[i][0], centres[i][1], seed, world, output));
  }

  /** The rival whose land covers a tile, if any. */
  landAt(x: number, y: number): Rival | null {
    return this.list.find((r) => r.isLand(x, y)) ?? null;
  }

  /** Tiles on the player's map covered by rival land. */
  foreignTiles() {
    const out: number[] = [];
    for (const r of this.list) for (const t of r.landTiles()) out.push(tileIndex(t.x, t.y));
    return out;
  }

  /** Works out where each rival's land touches the player's, announcing borders that have just formed. */
  refreshBorders(announce = true) {
    for (const r of this.list) {
      const was = r.bordering;
      r.border = [];
      for (const t of r.landTiles())
        for (const [dx, dy] of DIRS4) if (this.game.isActive(t.x + dx, t.y + dy)) r.border.push({ x: t.x + dx, y: t.y + dy, dx: -dx, dy: -dy });
      if (announce && !was && r.bordering)
        this.notify({ type: 'toast', text: `The land of ${r.name} now meets your island: a wall marks the border, and armies can cross it.`, kind: 'info' });
    }
  }

  /** Highest stage each rival may reach while the player is at their current stage. */
  private cap(r: Rival) {
    return Math.max(0, Math.min(LAST_STAGE, this.game.stage + difficulty.spec.lead + RIVAL.offsets[r.index]));
  }

  tick(dt: number) {
    const free = this.free;
    if (!free.length) return;
    for (const r of free) this.pending.set(r, (this.pending.get(r) ?? 0) + dt);
    const r = free[this.turn++ % free.length];
    const step = this.pending.get(r)!;
    if (step < RIVAL_STEP) return;
    this.pending.set(r, 0);
    if (!r.tick(step, this.cap(r))) return;
    this.onLand();
    r.refundStranded();
    this.notify({ type: 'toast', text: `${r.name}, a rival island, has grown into a ${STAGES[r.stage].name}.`, kind: 'info' });
  }

  /** Rivals not yet annexed. */
  get free() {
    return this.list.filter((r) => !r.annexed);
  }

  /**
   * Restores each rival; one without a town in the save (older saves, a new game) founds one afresh.
   * Returns the rivals an older save had made tributaries, which are to be annexed now.
   */
  load(saved: RivalSave[] | undefined): Rival[] {
    this.list.forEach((r, i) => r.load(saved?.[i]));
    return this.list.filter((r, i) => saved?.[i]?.tributary && !r.annexed);
  }
  toSave(): RivalSave[] {
    return this.list.map((r) => r.toSave());
  }

  /** A free rival strong enough to raid and not `busy`, picked at random with the stronger ones likelier; null if none is. */
  raider(minStage: number, busy: (r: Rival) => boolean): Rival | null {
    const able = this.free.filter((r) => r.stage >= minStage && r.garrison >= 1 && !busy(r));
    let roll = Math.random() * able.reduce((n, r) => n + r.stage, 0);
    for (const r of able) if ((roll -= r.stage) < 0) return r;
    return able[0] ?? null;
  }
}
