// The player's attacks on the rival islands: hoplites from the barracks sail over (or march across the border),
// fight their way through the town (see Siege) to plunder, burn or take the agora, and come home with what they won.
import { ATTACK_KINDS, EXPEDITION, RESOURCES, type AttackKind, type Cost } from './defs';
import type { Game } from './game';
import { CENTER, type Point } from './island';
import { pathLength, seaCourse } from './seaRoutes';
import type { Rival } from './rivals';
import { Siege, newSiege, type SiegeOutcome, type SiegeState } from './siege';
import { costEntries, type Building, type GameEvent } from './types';

/** Older saves also hold 'fighting' and 'sacking', from before the fight was played out in the town. */
export type ExpeditionPhase = 'outbound' | 'ashore' | 'homebound';

export interface Expedition {
  rival: number;
  kind: AttackKind;
  byLand: boolean;
  /** Hoplites sent, and those still standing (fractions are the wounded). */
  sent: number;
  soldiers: number;
  /** Fighting strength of each, fixed when they set out. */
  strength: number;
  phase: ExpeditionPhase;
  /** Seconds spent in the current phase, and the seconds each way takes. */
  time: number;
  travel: number;
  /** Defenders standing against them. */
  defenders: number;
  /** The fight in the rival's town, while they are ashore. */
  siege?: SiegeState;
  /** Whether they achieved anything, and what they carry home. */
  won: boolean;
  loot: Cost;
  /** The way there, in tile coordinates, from where they set off to where they land. */
  path: Point[];
}

/** Hoplites home from an expedition, resting before they can fight again, and the seconds left. */
export interface HopliteRest {
  men: number;
  left: number;
}

export class Expeditions {
  current: Expedition | null = null;
  rest: HopliteRest | null = null;
  /** The last sea course worked out, and what it depends on: courses change only when the map does. */
  private course: { key: string; path: Point[] } | null = null;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {}

  /** Hoplites on the expedition under way. */
  get abroad() {
    return this.current ? Math.ceil(this.current.soldiers) : 0;
  }
  get resting() {
    return this.rest?.men ?? 0;
  }
  /** Hoplites who cannot defend the island: away on the expedition, or resting after one. */
  get away() {
    return this.abroad + this.resting;
  }
  /** Whether the player's hoplites are marching on or fighting in this rival's town: like the player under a raid, it cannot strike back until they leave. */
  besieging(r: Rival) {
    const e = this.current;
    return !!e && e.rival === r.index && e.phase !== 'homebound';
  }
  /** Hoplites of this barracks still at home: those away are counted out of the barracks in building order. */
  homeAt(barracks: Building) {
    let away = this.away;
    for (const b of this.game.buildings) {
      if (b === barracks) return Math.max(0, b.assigned - away);
      if (b.type === 'barracks') away = Math.max(0, away - b.assigned);
    }
    return 0;
  }
  get rival(): Rival | null {
    return this.current ? this.game.rivals.list[this.current.rival] : null;
  }
  /** Seconds the current phase still has to run, where it has a set length. */
  get timeLeft() {
    const e = this.current;
    if (!e) return 0;
    if (e.phase === 'ashore') return Math.max(0, EXPEDITION.maxTime - (e.siege?.time ?? 0));
    return Math.max(0, e.travel - e.time);
  }

  /** Why an expedition against this rival cannot set out, or null if it can. */
  sendError(r: Rival): string | null {
    if (this.current) return 'Your hoplites are already away on an expedition.';
    if (r.annexed) return `${r.name} is already yours.`;
    if (this.game.raids.ashore || this.game.raids.landingIn) return 'Not while your island is under attack.';
    if (!this.game.hoplites().count && this.rest) return `Your hoplites are resting after the last expedition: ${Math.ceil(this.rest.left)}s.`;
    if (!this.game.hoplites().count) return 'You need hoplites on duty in a Barracks.';
    if (!r.bordering && !this.harbor(r)) return `${r.name} lies across the sea: build a Harbor for your warships.`;
    return null;
  }

  /** How they would go, and how long each way takes. */
  route(r: Rival): { byLand: boolean; path: Point[]; travel: number } {
    if (r.bordering) {
      // from the agora across the border where the two islands meet
      const path: Point[] = [[CENTER, CENTER], r.landfall];
      return { byLand: true, path, travel: pathLength(path) / EXPEDITION.marchSpeed };
    }
    const path = this.seaPath(r);
    return { byLand: false, path, travel: pathLength(path) / (EXPEDITION.shipSpeed * this.game.bonuses.fleetSpeed) };
  }

  /** The course from the player's nearest harbor to the rival's, kept until the map changes. */
  private seaPath(r: Rival): Point[] {
    const h = this.harbor(r);
    const dir = h ? this.game.waterDir(h.x, h.y) : null;
    const from: Point = h && dir ? [h.x + dir[0], h.y + dir[1]] : [CENTER, CENTER];
    const key = `${r.index}|${r.stage}|${from}|${this.game.mapRevision}`;
    if (this.course?.key !== key) this.course = { key, path: seaCourse(this.game, from, r.mooring) };
    return this.course.path;
  }

  /** The player's harbor nearest the rival, where warships set out from. */
  private harbor(r: Rival) {
    const harbors = this.game.buildings.filter((b) => b.type === 'harbor' && b.status !== 'noRoad');
    return harbors.sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0] ?? null;
  }

  send(r: Rival, kind: AttackKind, count: number): boolean {
    const g = this.game.hoplites();
    if (this.sendError(r) || count < 1) return false;
    const n = Math.min(count, g.count);
    const way = this.route(r);
    this.current = {
      rival: r.index,
      kind,
      byLand: way.byLand,
      sent: n,
      soldiers: n,
      strength: g.strength,
      phase: 'outbound',
      time: 0,
      travel: way.travel,
      defenders: 0,
      won: false,
      loot: {},
      path: way.path,
    };
    const how = way.byLand ? 'march across the border' : 'sail';
    this.notify({ type: 'toast', text: `${n} hoplites ${how} to ${ATTACK_KINDS[kind].verb} ${r.name}.`, kind: 'info' });
    this.notify({ type: 'raid', what: 'departed' });
    return true;
  }

  tick(dt: number) {
    this.recover(dt);
    const e = this.current;
    if (!e) return;
    const r = this.game.rivals.list[e.rival];
    e.time += dt;
    if (e.phase === 'outbound' && e.time >= e.travel) this.arrive(e, r);
    else if (e.phase === 'homebound' && e.time >= e.travel) this.home(e, r);
    else if (e.phase !== 'outbound' && e.phase !== 'homebound') this.besiege(e, r, dt);
  }

  private recover(dt: number) {
    if (!this.rest) return;
    this.rest.left -= dt;
    if (this.rest.left <= 0) this.rest = null;
  }

  private next(e: Expedition, phase: ExpeditionPhase) {
    e.phase = phase;
    e.time = 0;
  }

  /** Where they come ashore: across the border, or at the rival's harbor. */
  private landing(e: Expedition, r: Rival): Point {
    return e.byLand ? r.landfall : [r.harbor.x, r.harbor.y];
  }

  private arrive(e: Expedition, r: Rival) {
    e.siege = newSiege(r, e.kind, Math.ceil(e.soldiers), this.landing(e, r));
    this.next(e, 'ashore');
    this.notify({ type: 'toast', text: `Your hoplites landed on ${r.name}: ${Math.floor(r.garrison)} defenders stand against them, and more are arming.`, kind: 'info' });
  }

  /** One step of the fight in the town; each hoplite who falls was a citizen. */
  private besiege(e: Expedition, r: Rival, dt: number) {
    if (e.phase !== 'ashore') this.next(e, 'ashore');
    e.siege ??= newSiege(r, e.kind, Math.ceil(e.soldiers), this.landing(e, r));
    const siege = new Siege(this.game, r, e.kind, e.siege, e.strength);
    const outcome = siege.tick(dt);
    this.game.pop = Math.max(0, this.game.pop - siege.fallen);
    e.soldiers = e.siege.attackers.reduce((n, q) => n + q.men, 0);
    e.defenders = e.siege.defenders.reduce((n, q) => n + q.men, 0);
    this.settle(e, r, outcome);
  }

  private settle(e: Expedition, r: Rival, outcome: SiegeOutcome) {
    const done = e.siege?.done.length ?? 0;
    if (outcome === 'lost') {
      this.current = null;
      this.game.raids.retaliate(r);
      this.notify({ type: 'toast', text: `Your expedition against ${r.name} was wiped out: all ${e.sent} hoplites fell.`, kind: 'error' });
    } else if (outcome === 'taken') {
      this.won(e, r);
      this.game.annex(r);
      this.notify({ type: 'toast', text: `${r.name} is conquered! Its land, roads, buildings and stores are now part of your island.`, kind: 'good' });
      this.next(e, 'homebound');
    } else if (outcome === 'goal') {
      const what = e.kind === 'destroy' ? `set ${done} buildings of ${r.name} ablaze` : `stripped ${done} buildings of ${r.name}`;
      this.notify({ type: 'toast', text: `Your hoplites ${what} and fall back to the ships.`, kind: 'good' });
    } else if (outcome === 'timeout') {
      this.notify({ type: 'toast', text: `Your hoplites could not finish the job on ${r.name} and fall back.`, kind: 'error' });
    } else if (outcome === 'withdrawn') {
      if (done) this.won(e, r);
      this.next(e, 'homebound');
    }
  }

  /** What they carry off and what the island loses for what they achieved; an island they beat no longer takes tribute. */
  private won(e: Expedition, r: Rival) {
    e.won = true;
    const s = e.siege!;
    if (e.kind === 'raid') {
      const share = (s.done.length / Math.max(1, EXPEDITION.lootSites)) * EXPEDITION.plunder * this.game.bonuses.expeditionLootMult;
      e.loot = r.plunder(Math.min(1, share));
    }
    if (this.game.tribute.current?.rival === r.index) this.game.tribute.end(`You beat ${r.name}: you no longer pay it tribute.`);
  }

  private home(e: Expedition, r: Rival) {
    this.current = null;
    this.game.raids.retaliate(r);
    for (const [res, v] of costEntries(e.loot)) this.game.res[res] += v;
    const back = Math.ceil(e.soldiers);
    if (back) this.rest = { men: this.resting + back, left: EXPEDITION.restTime * this.game.bonuses.hopliteRestMult };
    const fell = e.sent - back;
    const losses = fell ? `, ${fell} fell` : ', none lost';
    const loot = costEntries(e.loot)
      .filter(([, v]) => v > 0)
      .map(([res, v]) => `${v} ${res === 'gold' ? 'drachmae' : RESOURCES[res].name.toLowerCase()}`)
      .join(', ');
    const text = e.won
      ? `${back} hoplites came home from ${r.name}${losses}${loot ? `, bringing ${loot}` : ''}.`
      : `${back} hoplites came home from ${r.name}${losses}.`;
    this.notify({ type: 'toast', text, kind: e.won ? 'good' : 'info' });
  }

  load(saved: Expedition | undefined, rest: HopliteRest | undefined) {
    this.rest = rest ? { ...rest } : null;
    this.current = saved ? { ...saved, loot: { ...saved.loot }, siege: saved.siege && loadSiege(saved.siege) } : null;
  }
  toSave(): Expedition | undefined {
    const e = this.current;
    return e ? { ...e, loot: { ...e.loot }, siege: e.siege && loadSiege(e.siege) } : undefined;
  }
}

/** A copy of a siege without the paths its squads were following (worked out again when needed). */
function loadSiege(s: SiegeState): SiegeState {
  const squad = ({ route: _, ...q }: SiegeState['attackers'][number]) => ({ ...q });
  return { ...s, attackers: s.attackers.map(squad), defenders: s.defenders.map(squad), done: [...s.done], landing: [...s.landing] };
}
