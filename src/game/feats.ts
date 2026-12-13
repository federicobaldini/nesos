// Feats: optional goals for an island, checked every second. Each is done once and for all.
import { BUILDINGS, FEATS, FEAT_LIMITS, PARTNER_IDS, STAGES, TECHS_TO_FIND, type FeatId } from './defs';
import type { Game } from './game';
import type { GameEvent } from './types';

export interface FeatSave {
  done: FeatId[];
  feasts: number;
  wishes: number;
}

const CHECK_EVERY = 1;

export class Feats {
  readonly done = new Set<FeatId>();
  /** Feasts held and requests delivered so far. */
  private feasts = 0;
  private wishes = 0;
  private wait = 0;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {
    game.on((e) => {
      if (e.type === 'feast' && e.what === 'begun') this.feasts++;
      else if (e.type === 'request' && e.what === 'met') this.wishes++;
      else if (e.type === 'victory') this.finish(e.record.kind === 'wonder' ? 'temple' : 'conquest');
      else if (e.type === 'stage' && e.to === STAGES.length - 1) this.reachedPolis();
    });
  }

  tick(dt: number) {
    if ((this.wait -= dt) > 0) return;
    this.wait = CHECK_EVERY;
    for (const f of FEATS) if (!this.done.has(f.id) && this.count(f.id) >= f.need) this.finish(f.id);
  }

  /** How far a feat has come, out of its `need`. */
  count(id: FeatId): number {
    const { game } = this;
    const won = (kind: string) => Number(game.victory.won.some((w) => w.kind === kind));
    switch (id) {
      case 'temple':
        return won('wonder');
      case 'conquest':
        return won('conquest');
      case 'crowd':
        return Math.floor(game.pop);
      case 'joy':
        return game.feasting || game.pop < FEAT_LIMITS.happyTown ? 0 : Math.round(game.happiness.value * 100);
      case 'feasts':
        return this.feasts;
      case 'wishes':
        return this.wishes;
      case 'ports':
        return Number(PARTNER_IDS.every((p) => game.trade.open.has(p)));
      case 'boons':
        return game.boons.granted.size;
      case 'scholar':
        return Number(game.techs.size >= TECHS_TO_FIND);
      // judged the moment the island becomes a Polis
      case 'swift':
      case 'compact':
        return 0;
    }
  }

  private reachedPolis() {
    const { victory, buildings } = this.game;
    if (victory.time !== null && victory.time <= FEAT_LIMITS.polisMinutes * 60) this.finish('swift');
    if (buildings.filter((b) => !BUILDINGS[b.type].decor).length <= FEAT_LIMITS.polisBuildings) this.finish('compact');
  }

  private finish(id: FeatId) {
    if (this.done.has(id)) return;
    this.done.add(id);
    this.notify({ type: 'feat', feat: id });
    this.notify({ type: 'toast', text: `Feat: ${FEATS.find((f) => f.id === id)!.name}!`, kind: 'good' });
  }

  load(save: FeatSave | undefined) {
    for (const id of save?.done ?? []) this.done.add(id);
    this.feasts = save?.feasts ?? 0;
    this.wishes = save?.wishes ?? 0;
  }
  toSave(): FeatSave {
    return { done: [...this.done], feasts: this.feasts, wishes: this.wishes };
  }
}
