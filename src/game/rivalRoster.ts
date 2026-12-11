// The rival islands together: where their land meets the player's, how far each may grow, which one raids next, and saving them.
import { RIVAL, STAGES } from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import { hash2, islandCentres } from './island';
import { Rival, type RivalSave } from './rivals';
import { DIRS4, tileIndex, type GameEvent } from './types';

const LAST_STAGE = STAGES.length - 1;

export class Rivals {
  readonly list: Rival[];
  /** No news of the rivals while time away from the game is caught up. */
  quiet = false;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
    /** Called when a rival's land changes, so the player's map can take it into account. */
    private onLand: () => void,
  ) {
    const seed = game.seed;
    const names = [...RIVAL.names].sort((a, b) => hash2(a.length, a.charCodeAt(0), seed) - hash2(b.length, b.charCodeAt(0), seed));
    const centres = islandCentres(seed).slice(1);
    this.list = RIVAL.colors.map((color, i) => new Rival(i, names[i], color, centres[i][0], centres[i][1], seed));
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
      if (announce && !was && r.bordering && !this.quiet)
        this.notify({ type: 'toast', text: `The land of ${r.name} now meets your island: a wall marks the border, and armies can cross it.`, kind: 'info' });
    }
  }

  /** Highest stage each rival may reach while the player is at their current stage. */
  private cap(r: Rival) {
    return Math.max(0, Math.min(LAST_STAGE, this.game.stage + difficulty.spec.lead + RIVAL.offsets[r.index]));
  }

  tick(dt: number) {
    const rate = difficulty.spec.growth * this.game.bonuses.rivalGrowthMult;
    for (const r of this.free) {
      r.heal(dt);
      if (!r.grow(dt * rate, this.cap(r))) continue;
      this.onLand();
      if (!this.quiet) this.notify({ type: 'toast', text: `${r.name}, a rival island, has grown into a ${STAGES[r.stage].name}.`, kind: 'info' });
    }
  }

  /** Rivals not yet annexed. */
  get free() {
    return this.list.filter((r) => !r.annexed);
  }

  /**
   * Saves from before the rivals existed: each one starts a stage below where it may grow.
   * Returns the rivals an older save had made tributaries, which are to be annexed now.
   */
  load(saved: RivalSave[] | undefined): Rival[] {
    this.list.forEach((r, i) => r.load(saved?.[i] ?? { stage: this.cap(r) - 1, progress: 0 }));
    return this.list.filter((r, i) => saved?.[i]?.tributary && !r.annexed);
  }
  toSave(): RivalSave[] {
    return this.list.map((r) => ({
      stage: r.stage,
      progress: r.progress,
      ...(r.annexed ? { annexed: true } : {}),
      ...(r.ruins.size ? { ruins: [...r.ruins] } : {}),
    }));
  }

  /** A free rival strong enough to raid, picked at random with the stronger ones likelier; null if none is. */
  raider(minStage: number): Rival | null {
    const able = this.free.filter((r) => r.stage >= minStage);
    let roll = Math.random() * able.reduce((n, r) => n + r.stage, 0);
    for (const r of able) if ((roll -= r.stage) < 0) return r;
    return able[0] ?? null;
  }

  /** Raiders coming home with loot speed their island's growth; raiders lost slow it. */
  afterRaid(r: Rival, plunder: number, losses: number) {
    r.addGrowth(plunder * RIVAL.lootGain - losses * RIVAL.defeatLoss);
  }
}
