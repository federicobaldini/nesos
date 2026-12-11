// The fight on a rival island once the player's army has landed: squads of hoplites spread through the town to plunder,
// burn or take the agora, while the rival keeps arming defenders who gather in squads and sally out against them.
import { EXPEDITION, RAID, RIVAL, type AttackKind } from './defs';
import type { Game } from './game';
import type { Point } from './island';
import type { Rival } from './rivals';
import { chooseGoal, nearest } from './siegeOrders';
import { tileIndex, type Building } from './types';
import { walkTo, type Walker } from './walkers';

export interface Squad extends Walker {
  id: number;
  /** Men still standing (fractions are the wounded). */
  men: number;
  /** Building it is going to or working at (tile index), to plunder or burn. */
  goal: number | null;
  /** Seconds spent working at its goal. */
  work: number;
  /** The enemy squad it is locked in battle with. */
  foe: number | null;
}

export interface SiegeState {
  attackers: Squad[];
  defenders: Squad[];
  nextId: number;
  time: number;
  /** Seconds the rival has spent arming its next defender, and defenders armed but not yet sallied out (older saves: none). */
  drill: number;
  reserve?: number;
  /** Seconds the hoplites have held the agora. */
  hold: number;
  /** Buildings plundered or burned, by tile index. */
  done: number[];
  /** How many the hoplites came to plunder or burn. */
  goalCount: number;
  /** They have what they came for, or ran out of time, and fall back to where they landed. */
  withdrawing: boolean;
  landing: Point;
  /** Part of a hoplite's life lost but not yet a whole one. */
  wounds: number;
}

/** What happened this step: 'goal' they have what they came for, 'timeout' they must fall back, 'taken' the agora is theirs,
 * 'withdrawn' they are back at the landing, 'lost' every one fell. */
export type SiegeOutcome = 'going' | 'goal' | 'timeout' | 'taken' | 'withdrawn' | 'lost';

/** Squads fall back to the landing within this many tiles of it (or against the squads standing there). */
const AT_LANDING = 1;
/** Squads land this far apart around the landing, in tiles. */
const LANDING_SPREAD = 0.6;
/** A squad of fewer men than this is gone. */
const LAST_MAN = 0.05;
/** A squad works at a building from the tile next to it, this near in tiles, rather than standing on it. */
const WORK_REACH = 1.1;
/** Share of the hold (or landing) radius a squad walks into before it stands: inside, with room to be shouldered aside
 * without stepping out, so squads gathered on one spot stand still instead of swarming its centre. */
const STAND_WITHIN = 0.7;
/** A squad this close to one already standing nearer the spot, in squad rooms, stands too: the crowd settles in rings. */
const STAND_TOUCH = 1.1;
/** Squads of one side keep this far apart, in tiles, so each can be told from the others. */
const SQUAD_ROOM = 0.9;

/** Men split into as few squads as the squad size allows, as even as can be. */
function split(men: number): number[] {
  const n = Math.ceil(men / EXPEDITION.squadSize);
  return Array.from({ length: n }, (_, i) => Math.floor(men / n) + (i < men % n ? 1 : 0));
}

function newSquad(s: SiegeState, x: number, y: number, men: number): Squad {
  return { id: s.nextId++, x, y, vx: 0, vy: 0, men, goal: null, work: 0, foe: null };
}

/** Where the rival's defenders muster: its agora and any barracks. */
function posts(r: Rival): Point[] {
  return [[r.x, r.y], ...r.buildings().filter((b) => b.type === 'barracks').map((b): Point => [b.x, b.y])];
}

/** The armies as the hoplites come ashore: their squads around the landing, the garrison at its posts. */
export function newSiege(r: Rival, kind: AttackKind, men: number, landing: Point): SiegeState {
  const s: SiegeState = { attackers: [], defenders: [], nextId: 1, time: 0, drill: 0, hold: 0, done: [], goalCount: 0, withdrawing: false, landing, wounds: 0 };
  split(men).forEach((n, i) => {
    const a = (i / Math.max(1, Math.ceil(men / EXPEDITION.squadSize))) * Math.PI * 2;
    s.attackers.push(newSquad(s, landing[0] + Math.cos(a) * LANDING_SPREAD, landing[1] + Math.sin(a) * LANDING_SPREAD, n));
  });
  const at = posts(r);
  split(Math.floor(r.garrison)).forEach((n, i) => s.defenders.push(newSquad(s, at[i % at.length][0], at[i % at.length][1], n)));
  const town = r.buildings().filter((b) => b.type !== 'hall').length;
  const [fewest, most] = EXPEDITION.burnGoal;
  s.goalCount = kind === 'raid' ? Math.min(EXPEDITION.lootSites, town) : kind === 'destroy' ? Math.min(town, Math.max(fewest, Math.min(most, Math.round(town * EXPEDITION.burnShare)))) : 0;
  return s;
}

/** Runs one step of a siege; the state lives in the expedition, so it is saved with it. */
export class Siege {
  /** Whole hoplites who fell this step: each was a citizen. */
  fallen = 0;
  /** Squads standing at the spot they gather on this step (ids). */
  private standing = new Set<number>();

  constructor(
    private game: Game,
    private r: Rival,
    private kind: AttackKind,
    private s: SiegeState,
    /** Fighting strength of each hoplite. */
    private strength: number,
  ) {}

  tick(dt: number): SiegeOutcome {
    const s = this.s;
    s.time += dt;
    this.drill(dt);
    this.engage();
    const goalReached = this.advance(dt);
    this.fight(dt);
    this.bury();
    if (!s.attackers.length) return 'lost';
    if (this.kind === 'conquest' && this.holdAgora(dt)) return 'taken';
    if (s.withdrawing) return s.attackers.every((a) => this.standing.has(a.id)) ? 'withdrawn' : 'going';
    if (goalReached) return this.withdraw('goal');
    return s.time >= EXPEDITION.maxTime ? this.withdraw('timeout') : 'going';
  }

  private withdraw(why: 'goal' | 'timeout'): SiegeOutcome {
    this.s.withdrawing = true;
    for (const a of this.s.attackers) a.goal = null;
    return why;
  }

  /**
   * The rival keeps arming men while it is attacked: one more defender each drill time, while it has fewer than its garrison
   * (more against a conquest). They sally out together, from the agora if the hoplites are at it, else from any post.
   */
  private drill(dt: number) {
    const s = this.s;
    s.drill += dt;
    if (s.drill < RIVAL.drillTime[this.r.stage]) return;
    s.drill = 0;
    const cap = this.r.garrison * (this.kind === 'conquest' ? EXPEDITION.levy : 1);
    const reserve = s.reserve ?? 0;
    if (s.defenders.reduce((n, d) => n + d.men, reserve) >= cap) return;
    s.reserve = reserve + 1;
    if (s.reserve < EXPEDITION.sally) return;
    const at = posts(this.r);
    const [x, y] = s.attackers.some((a) => this.nearAgora(a, EXPEDITION.citadelRadius)) ? at[0] : at[Math.floor(Math.random() * at.length)];
    s.defenders.push(newSquad(s, x, y, s.reserve));
    s.reserve = 0;
  }

  /** Squads within reach of an enemy lock in battle with it; a squad whose foe got away is free again. */
  private engage() {
    const { attackers, defenders } = this.s;
    for (const [mine, theirs] of [
      [attackers, defenders],
      [defenders, attackers],
    ]) {
      for (const q of mine) {
        const foe = q.foe === null ? undefined : theirs.find((o) => o.id === q.foe);
        if (foe && Math.hypot(foe.x - q.x, foe.y - q.y) <= EXPEDITION.engageRange * 1.5) continue;
        const near = nearest(theirs, q.x, q.y);
        q.foe = near && Math.hypot(near.x - q.x, near.y - q.y) <= EXPEDITION.engageRange ? near.id : null;
      }
    }
  }

  /** Every squad not fighting moves on: true once the hoplites have plundered or burned all they came for. */
  private advance(dt: number) {
    const s = this.s;
    for (const q of [...s.attackers, ...s.defenders]) q.vx = q.vy = 0;
    for (const d of s.defenders) if (d.foe === null) this.walk(d, nearest(s.attackers, d.x, d.y) ?? { x: this.r.x, y: this.r.y }, dt);
    this.standing.clear();
    // nearest the rally spot first, so a squad knows whether the ones ahead of it already stand
    const [rx, ry] = s.withdrawing ? s.landing : [this.r.x, this.r.y];
    const order = [...s.attackers].sort((p, q) => Math.hypot(p.x - rx, p.y - ry) - Math.hypot(q.x - rx, q.y - ry));
    for (const a of order) if (a.foe === null) this.attackerStep(a, dt);
    this.keepApart(s.attackers);
    this.keepApart(s.defenders);
    return s.goalCount > 0 && s.done.length >= s.goalCount;
  }

  private attackerStep(a: Squad, dt: number) {
    const s = this.s;
    if (s.withdrawing) return this.gather(a, { x: s.landing[0], y: s.landing[1] }, AT_LANDING, dt);
    const threat = nearest(s.defenders, a.x, a.y);
    if (threat && Math.hypot(threat.x - a.x, threat.y - a.y) < EXPEDITION.aggroRange) return this.walk(a, threat, dt);
    if (this.kind === 'conquest') return this.gather(a, this.r, EXPEDITION.holdRadius, dt);
    const b = this.goalOf(a);
    if (!b) return;
    if (Math.hypot(b.x - a.x, b.y - a.y) <= WORK_REACH || this.walk(a, b, dt)) this.work(a, b, dt);
  }

  /**
   * Squads of a side crowding each other step apart, each half the way, never off the land. A marching squad is never
   * pushed back against its way, or a column on a narrow road would hold itself up: it shoulders the others aside instead.
   */
  private keepApart(list: Squad[]) {
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [p, q] = [list[i], list[j]];
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d >= SQUAD_ROOM) continue;
        // squads on the very same spot part along a fixed slant
        const [ux, uy] = d > 1e-3 ? [(q.x - p.x) / d, (q.y - p.y) / d] : [Math.SQRT1_2, -Math.SQRT1_2];
        const push = (SQUAD_ROOM - d) / 2;
        this.nudge(p, -ux * push, -uy * push);
        this.nudge(q, ux * push, uy * push);
      }
  }

  private nudge(q: Squad, dx: number, dy: number) {
    const speed = Math.hypot(q.vx, q.vy);
    const against = speed > 0 ? (dx * q.vx + dy * q.vy) / speed : 0;
    if (against < 0) {
      dx -= (against * q.vx) / speed;
      dy -= (against * q.vy) / speed;
    }
    if (q.foe !== null || !this.game.isGround(Math.round(q.x + dx), Math.round(q.y + dy))) return;
    q.x += dx;
    q.y += dy;
  }

  /** Walk to a spot shared by every squad, standing once well inside its radius or against the squads standing there. */
  private gather(q: Squad, at: { x: number; y: number }, radius: number, dt: number) {
    const inside = Math.hypot(at.x - q.x, at.y - q.y) <= radius * STAND_WITHIN;
    const against = this.s.attackers.some((o) => this.standing.has(o.id) && Math.hypot(o.x - q.x, o.y - q.y) < SQUAD_ROOM * STAND_TOUCH);
    if (inside || against) this.standing.add(q.id);
    else this.walk(q, at, dt);
  }

  private walk(q: Squad, to: { x: number; y: number }, dt: number) {
    return walkTo(this.game, q, to.x, to.y, EXPEDITION.fieldSpeed, dt);
  }

  /** The building a squad is going for, choosing a new one when it has none. */
  private goalOf(a: Squad): Building | null {
    const town = this.r.buildings();
    const current = a.goal === null ? undefined : town.find((b) => tileIndex(b.x, b.y) === a.goal);
    if (current && !this.s.done.includes(a.goal!)) return current;
    const taken = new Set([...this.s.done, ...this.s.attackers.map((o) => o.goal)]);
    const b = chooseGoal(town, taken, a.x, a.y, this.kind);
    a.goal = b ? tileIndex(b.x, b.y) : null;
    a.work = 0;
    return b;
  }

  /** Plundering or setting alight the building it reached. */
  private work(a: Squad, b: Building, dt: number) {
    a.work += dt;
    const destroy = this.kind === 'destroy';
    if (a.work < (destroy ? EXPEDITION.burnTime : EXPEDITION.lootTime)) return;
    const tile = tileIndex(b.x, b.y);
    this.s.done.push(tile);
    a.goal = null;
    a.work = 0;
    if (!destroy) return;
    this.r.burn(b);
  }

  /** The front ranks of each squad in battle strike its foe; defenders fight harder near their agora. */
  private fight(dt: number) {
    const s = this.s;
    const hit = EXPEDITION.killRate * dt;
    const defender = this.r.strength;
    const blows = new Map<number, number>();
    const strike = (q: Squad, foes: Squad[], strength: number) => {
      if (q.foe === null || !foes.some((o) => o.id === q.foe)) return;
      blows.set(q.foe, (blows.get(q.foe) ?? 0) + Math.min(q.men, RAID.frontage) * strength * hit);
    };
    for (const a of s.attackers) strike(a, s.defenders, this.strength);
    for (const d of s.defenders) strike(d, s.attackers, defender * (this.nearAgora(d, EXPEDITION.citadelRadius) ? EXPEDITION.citadel : 1));
    for (const d of s.defenders) {
      const lost = Math.min(d.men, blows.get(d.id) ?? 0);
      d.men -= lost;
      this.r.lose(lost);
    }
    for (const a of s.attackers) {
      const lost = Math.min(a.men, blows.get(a.id) ?? 0);
      a.men -= lost;
      s.wounds += lost;
    }
    while (s.wounds >= 1) {
      s.wounds--;
      this.fallen++;
    }
  }

  /** Squads with no one left standing are gone, and no one fights them any more. */
  private bury() {
    const s = this.s;
    s.attackers = s.attackers.filter((q) => q.men > LAST_MAN);
    s.defenders = s.defenders.filter((q) => q.men > LAST_MAN);
    const alive = (list: Squad[], id: number | null) => id !== null && list.some((o) => o.id === id);
    for (const a of s.attackers) if (!alive(s.defenders, a.foe)) a.foe = null;
    for (const d of s.defenders) if (!alive(s.attackers, d.foe)) d.foe = null;
  }

  private nearAgora(q: Squad, radius: number) {
    return Math.hypot(q.x - this.r.x, q.y - this.r.y) <= radius;
  }

  /** Hoplites at the agora with no defender left near it hold it; held long enough, the island is theirs. */
  private holdAgora(dt: number) {
    const s = this.s;
    const r = EXPEDITION.holdRadius;
    if (s.attackers.some((a) => this.nearAgora(a, r)) && !s.defenders.some((d) => this.nearAgora(d, r))) s.hold += dt;
    return s.hold >= EXPEDITION.holdTime;
  }
}
