// The player's attacks on the rival islands: hoplites from the barracks sail over (or march across the border),
// fight the defenders, raid, burn or take the agora, and come home with what they won.
import { ATTACK_KINDS, EXPEDITION, RESOURCES, RIVAL, RIVAL_LOOT, TRIBUTE, type AttackKind, type Cost } from './defs';
import type { Game } from './game';
import { CENTER } from './island';
import type { Rival } from './rivals';
import { costEntries, type GameEvent } from './types';

export type ExpeditionPhase = 'outbound' | 'fighting' | 'sacking' | 'homebound';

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
  /** Defenders still standing, and part of a hoplite's life lost but not yet a whole one. */
  defenders: number;
  wounds: number;
  /** Whether they beat the defenders, and what they carry home. */
  won: boolean;
  loot: Cost;
  /** The way there, in tile coordinates, from where they set off to where they land. */
  path: Point[];
}

type Point = [number, number];

/** Warships keep at least this far from the island's centre, in tiles, so they sail round it and never over it. */
const SEA_LANE = 24;
/** Step along the lane round the island, in radians. */
const LANE_STEP = 0.15;

/** Length of a path, in tiles. */
const pathLength = (p: Point[]) => p.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

/** The point a share `k` of the way along a path, and the direction it heads there. */
export function alongPath(p: Point[], k: number): { at: Point; dir: Point } {
  let left = Math.max(0, Math.min(1, k)) * pathLength(p);
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= d || i === p.length - 1) {
      const f = d ? Math.min(1, left / d) : 0;
      return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], dir: [b[0] - a[0], b[1] - a[1]] };
    }
    left -= d;
  }
  return { at: p[0], dir: [0, 0] };
}

/** A sea route from the harbor out to the lane round the island, along it, and across to the rival. */
function seaRoute(from: Point, to: Point): Point[] {
  const angle = (p: Point) => Math.atan2(p[1] - CENTER, p[0] - CENTER);
  const lane = (a: number): Point => [CENTER + Math.cos(a) * SEA_LANE, CENTER + Math.sin(a) * SEA_LANE];
  const a0 = angle(from);
  let turn = angle(to) - a0;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const path: Point[] = [from];
  const steps = Math.ceil(Math.abs(turn) / LANE_STEP);
  for (let i = 0; i <= steps; i++) path.push(lane(a0 + (turn * i) / Math.max(1, steps)));
  path.push(to);
  return path;
}

/** Seconds a raid takes to strip the island once the defenders are beaten. */
const RAID_TIME = 5;

export class Expeditions {
  current: Expedition | null = null;

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {}

  /** Hoplites away from the island, who cannot defend it. */
  get away() {
    return this.current ? Math.ceil(this.current.soldiers) : 0;
  }
  get rival(): Rival | null {
    return this.current ? this.game.rivals.list[this.current.rival] : null;
  }
  /** Seconds the current phase still has to run, where it has a set length. */
  get timeLeft() {
    const e = this.current;
    if (!e) return 0;
    const length = e.phase === 'fighting' ? EXPEDITION.maxFight : e.phase === 'sacking' ? this.sackTime(e.kind) : e.travel;
    return Math.max(0, length - e.time);
  }

  /** Why an expedition against this rival cannot set out, or null if it can. */
  sendError(r: Rival): string | null {
    if (this.current) return 'Your hoplites are already away on an expedition.';
    if (r.tributary) return `${r.name} already pays you tribute.`;
    if (this.game.raids.ashore || this.game.raids.landingIn) return 'Not while your island is under attack.';
    if (!this.game.hoplites().count) return 'You need hoplites on duty in a Barracks.';
    if (!r.bordering && !this.harbor(r)) return `${r.name} lies across the sea: build a Harbor for your warships.`;
    return null;
  }

  /** How they would go, and how long each way takes. */
  route(r: Rival): { byLand: boolean; path: Point[]; travel: number } {
    if (r.bordering) {
      // from the agora along the land bridge, which runs straight to the rival's centre
      const path: Point[] = [
        [CENTER, CENTER],
        [r.x, r.y],
      ];
      return { byLand: true, path, travel: pathLength(path) / EXPEDITION.marchSpeed };
    }
    const h = this.harbor(r);
    const dir = h ? this.game.waterDir(h.x, h.y) : null;
    const path = seaRoute(h && dir ? [h.x + dir[0], h.y + dir[1]] : [CENTER, CENTER], r.mooring);
    return { byLand: false, path, travel: pathLength(path) / (EXPEDITION.shipSpeed * this.game.bonuses.fleetSpeed) };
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
      wounds: 0,
      won: false,
      loot: {},
      path: way.path,
    };
    const how = way.byLand ? 'march across the border' : 'sail';
    this.notify({ type: 'toast', text: `${n} hoplites ${how} to ${ATTACK_KINDS[kind].verb} ${r.name}.`, kind: 'info' });
    this.notify({ type: 'raid', what: 'sighted' });
    return true;
  }

  tick(dt: number) {
    const e = this.current;
    if (!e) return;
    const r = this.game.rivals.list[e.rival];
    e.time += dt;
    if (e.phase === 'outbound' && e.time >= e.travel) this.arrive(e, r);
    else if (e.phase === 'fighting') this.fight(e, r, dt);
    else if (e.phase === 'sacking' && e.time >= this.sackTime(e.kind)) this.sack(e, r);
    else if (e.phase === 'homebound' && e.time >= e.travel) this.home(e, r);
  }

  private next(e: Expedition, phase: ExpeditionPhase) {
    e.phase = phase;
    e.time = 0;
  }

  private sackTime(kind: AttackKind) {
    return kind === 'conquest' ? TRIBUTE.holdTime : kind === 'destroy' ? EXPEDITION.burnTime : RAID_TIME;
  }

  private arrive(e: Expedition, r: Rival) {
    e.defenders = r.garrison * (e.kind === 'conquest' ? EXPEDITION.citadel : 1);
    this.next(e, e.defenders > 0 ? 'fighting' : 'sacking');
    if (e.defenders > 0) this.notify({ type: 'toast', text: `Your hoplites reached ${r.name}: ${Math.ceil(e.defenders)} defenders stand against them.`, kind: 'info' });
  }

  /** Both sides lose men in proportion to the other's strength; each hoplite who falls was a citizen. */
  private fight(e: Expedition, r: Rival, dt: number) {
    const hit = EXPEDITION.killRate * dt;
    const theirs = e.defenders * RIVAL.defenderStrength;
    const killed = Math.min(e.defenders, e.soldiers * e.strength * hit);
    e.defenders -= killed;
    r.wounded += killed;
    e.wounds += Math.min(e.soldiers, theirs * hit);
    while (e.wounds >= 1 && e.soldiers > 0) {
      e.wounds--;
      e.soldiers = Math.max(0, e.soldiers - 1);
      this.game.pop = Math.max(0, this.game.pop - 1);
    }
    if (e.soldiers <= 0) {
      this.current = null;
      this.notify({ type: 'toast', text: `Your expedition against ${r.name} was wiped out: all ${e.sent} hoplites fell.`, kind: 'error' });
    } else if (e.defenders <= 0.01) {
      e.won = true;
      this.next(e, 'sacking');
    } else if (e.time >= EXPEDITION.maxFight) {
      this.next(e, 'homebound');
      this.notify({ type: 'toast', text: `Your hoplites could not break the defenders of ${r.name} and fall back.`, kind: 'error' });
    }
  }

  /** The defenders are beaten: the island is stripped, burned or made to pay tribute. */
  private sack(e: Expedition, r: Rival) {
    e.won = true;
    if (e.kind === 'raid') {
      const k = Math.min(1, e.soldiers / EXPEDITION.fullCrew) * this.game.bonuses.expeditionLootMult;
      for (const [res, v] of costEntries(RIVAL_LOOT[r.stage])) e.loot[res] = Math.round(v * k);
      r.addGrowth(-EXPEDITION.raidSetback);
    } else if (e.kind === 'destroy') {
      r.addGrowth(-EXPEDITION.destroySetback);
      this.notify({ type: 'toast', text: `Your hoplites set ${r.name} ablaze: it will take a long time to rebuild.`, kind: 'good' });
    } else {
      r.tributary = true;
      this.notify({ type: 'toast', text: `${r.name} is conquered! It will pay you tribute and attack you no more.`, kind: 'good' });
    }
    if (this.game.tribute?.rival === r.index) this.game.endTribute(`You beat ${r.name}: you no longer pay it tribute.`);
    this.next(e, 'homebound');
  }

  private home(e: Expedition, r: Rival) {
    this.current = null;
    for (const [res, v] of costEntries(e.loot)) this.game.res[res] += v;
    const back = Math.ceil(e.soldiers);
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

  load(saved: Expedition | undefined) {
    this.current = saved ? { ...saved, loot: { ...saved.loot } } : null;
  }
  toSave(): Expedition | undefined {
    return this.current ? { ...this.current, loot: { ...this.current.loot } } : undefined;
  }
}
