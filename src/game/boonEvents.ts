// Boons that act on a clock: dolphins bringing fish, the masked god inspiring a building, foundry fires, Talos's meals and Pandora's misfortunes.
import { BOON, BUILDINGS, MISFORTUNES, type BoonId } from './defs';
import type { Game } from './game';
import { costEntries, type Building, type GameEvent } from './types';

/** A building singled out for a while: inspired by the theatre, or burning at the forge. */
interface Spell {
  id: number;
  left: number;
}

const between = ([lo, hi]: number[]) => lo + Math.random() * (hi - lo);

export class BoonEvents {
  private dolphinsIn: number = BOON.dolphins.every;
  private theatreIn: number = BOON.theatre.every;
  private forgeIn = between(BOON.forge.every);
  private pandoraIn = between(BOON.pandora.every);
  /** The building the masked god inspires. */
  inspired: Spell | null = null;
  /** The foundry on fire. */
  burning: Spell | null = null;
  /** Talos has bronze to eat and walks the shore. */
  talosAwake = true;

  constructor(
    private game: Game,
    private has: (id: BoonId) => boolean,
    private notify: (e: GameEvent) => void,
  ) {}

  tick(dt: number) {
    this.inspired = fade(this.inspired, dt);
    this.burning = fade(this.burning, dt);
    if (this.has('dolphins') && (this.dolphinsIn -= dt) <= 0) this.dolphins();
    if (this.has('theatre') && (this.theatreIn -= dt) <= 0) this.inspire();
    if (this.has('forge') && (this.forgeIn -= dt) <= 0) this.setForgeAlight();
    if (this.has('pandora') && (this.pandoraIn -= dt) <= 0) this.misfortune();
    if (this.has('talos')) this.feedTalos(dt);
  }

  private dolphins() {
    this.dolphinsIn = BOON.dolphins.every;
    const harbors = this.game.buildings.filter((b) => b.type === 'harbor' && b.status === 'ok').length;
    this.game.res.fish += harbors * BOON.dolphins.fish;
  }

  private inspire() {
    this.theatreIn = BOON.theatre.every;
    const b = pick(this.game.buildings.filter((o) => o.status === 'ok' && BUILDINGS[o.type].produces));
    if (!b) return;
    this.inspired = { id: b.id, left: BOON.theatre.lasts };
    this.notify({ type: 'toast', text: `Dionysus puts on a mask: your ${BUILDINGS[b.type].name} makes three times as much for a while.`, kind: 'good' });
  }

  private setForgeAlight() {
    this.forgeIn = between(BOON.forge.every);
    const b = pick(this.game.buildings.filter((o) => o.type === 'foundry' && o.status === 'ok'));
    if (!b) return;
    this.burning = { id: b.id, left: BOON.forge.stall };
    this.notify({ type: 'toast', text: 'The limping god stoked a foundry too hot: it is on fire!', kind: 'error' });
  }

  private misfortune() {
    this.pandoraIn = between(BOON.pandora.every);
    const m = pick(MISFORTUNES)!;
    const g = this.game;
    for (const [r, share] of costEntries(m.lose)) g.res[r] *= 1 - share;
    if (m.pop) g.pop = Math.max(1, g.pop * (1 - m.pop));
    this.notify({ type: 'toast', text: `${m.text}!`, kind: 'error' });
  }

  private feedTalos(dt: number) {
    const meal = BOON.talos.bronze * dt;
    const awake = this.game.res.bronze >= meal;
    if (awake) this.game.res.bronze -= meal;
    if (awake !== this.talosAwake) this.notify({ type: 'toast', text: awake ? 'Talos has bronze again and wades back into the shallows.' : 'Talos has no bronze left to eat and falls asleep.', kind: awake ? 'good' : 'error' });
    this.talosAwake = awake;
  }
}

function fade(s: Spell | null, dt: number) {
  if (!s) return null;
  s.left -= dt;
  return s.left > 0 ? s : null;
}

function pick<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

/** Whether a spell is on a building. */
export const under = (s: Spell | null, b: Building) => s?.id === b.id;
