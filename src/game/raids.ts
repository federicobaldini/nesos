// Attacks from the rival islands, by sea or across a land border: raiders sighted, landing in bands, the hoplites marching out against each band,
// pillage, fire or the taking of the agora, and the report when they leave.
import {
  BUILDINGS,
  CONQUEST_MAX_GAP,
  CONQUEST_MIN_STAGE,
  ENEMY_ATTACK,
  RAID,
  RAID_SIZE,
  RAID_START_STAGE,
  RESOURCE_IDS,
  RESOURCES,
  TRIBUTE,
  type AttackKind,
} from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import type { Point } from './island';
import { raidReport, sightedText } from './raidReport';
import { crossings, landingSites } from './raidSites';
import { seaCourse } from './seaRoutes';
import type { Rival } from './rivals';
import type { Building, GameEvent } from './types';

export type FrontPhase = 'approaching' | 'ashore' | 'retreating' | 'sailing';

/** Something that walks the island, in tile coordinates, with its speed this step in tiles a second (to draw it smoothly between steps). */
export interface Walker {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** One band of raiders and its ship. */
export interface RaidFront extends Walker {
  /** Tile where the band lands (a beach, or the border), and the direction it came from: the open sea, or the rival's land. */
  landX: number;
  landY: number;
  dx: number;
  dy: number;
  phase: FrontPhase;
  /** Raiders still standing, out of those landed (fractions are the wounded). */
  raiders: number;
  landed: number;
  /** Hoplites sent against this band this step, where they are (they march out from the barracks), and whether they have reached it. */
  defenders: number;
  squad: Walker;
  engaged: boolean;
  /** Share of the island's goods carried off so far, and the share the band came for. */
  plunder: number;
  plunderGoal?: number;
  /** Seconds the band has held the agora, in a conquest. */
  hold?: number;
  burned: number;
  burnGoal: number;
  /** Building the band is heading for or setting alight, and seconds spent at it. */
  target: number | null;
  fire: number;
  /** Seconds since the ship cast off. */
  sailed: number;
  /** The ship's course over the water from the rival's harbor to the beach (none overland, or in older saves). */
  course?: Point[];
}

export interface RaidState {
  /** Seconds until the next sails are sighted. */
  next: number;
  /** Seconds since the bands landed: negative while their ships are still sailing in. */
  time: number;
  fronts: RaidFront[];
  /** The rival island the raiders sailed from (saves from before the rivals have none). */
  rival?: number;
  /** What they came for (older saves: a raid), and whether they came overland. */
  kind?: AttackKind;
  byLand?: boolean;
  /** A conquest that has taken the agora. */
  conquered?: boolean;
  /** Hoplites mustered at the landing, the strength of each, and how many have fallen. */
  mustered: number;
  strength: number;
  fallen: number;
  /** Part of a hoplite's life lost but not yet a whole one. */
  wounds: number;
  /** Goods and drachmae carried off and buildings burned, for the report when they leave. */
  stolen: number;
  gold: number;
  burned: number;
}

/** A band this close to where it is going has arrived, in tiles. */
const ARRIVED = 0.05;

export const idleRaid = (next: number): RaidState => ({ next, time: 0, fronts: [], mustered: 0, strength: 0, fallen: 0, wounds: 0, stolen: 0, gold: 0, burned: 0 });

export class Raids {
  private state = idleRaid(RAID.firstDelay);

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {}

  get fronts(): readonly RaidFront[] {
    return this.state.fronts;
  }
  /** The island the current raid sailed from. */
  get rival(): Rival {
    return this.game.rivals.list[this.state.rival ?? 0];
  }
  get kind(): AttackKind {
    return this.state.kind ?? 'raid';
  }
  get byLand() {
    return !!this.state.byLand;
  }
  /** Seconds until the sighted ships land; 0 when none are on their way. */
  get landingIn() {
    return this.state.fronts.length && this.state.time < 0 ? -this.state.time : 0;
  }
  /** Raiders are on the island. */
  get ashore() {
    return this.state.fronts.length > 0 && this.state.time >= 0;
  }
  /** Hoplites still able to fight in the current raid. */
  get hoplites() {
    return Math.max(0, this.state.mustered - this.state.fallen);
  }
  /** Bands locked in battle with the hoplites. */
  get battles() {
    return this.state.fronts.reduce((n, f) => n + (f.engaged ? 1 : 0), 0);
  }
  get raiders() {
    return this.state.fronts.reduce((n, f) => n + (f.phase === 'ashore' ? Math.ceil(f.raiders) : 0), 0);
  }
  /** Seconds until the raiders must leave, whatever they have achieved. */
  get timeLeft() {
    return Math.max(0, RAID.shoreTime - this.state.time);
  }

  load(saved: RaidState | undefined) {
    if (!saved) return;
    const fronts = saved.fronts.map((f) => ({ ...f, vx: 0, vy: 0, target: null, fire: 0, engaged: false, squad: { ...(f.squad ?? f), vx: 0, vy: 0 } }));
    this.state = { ...saved, fronts };
  }
  toSave(): RaidState {
    return { ...this.state, fronts: this.state.fronts.map((f) => ({ ...f, squad: { ...f.squad } })) };
  }

  tick(dt: number) {
    const s = this.state;
    if (this.game.stage < RAID_START_STAGE) return;
    if (!s.fronts.length) {
      s.next -= dt;
      if (s.next <= 0) this.sight();
      return;
    }
    const before = s.time;
    s.time += dt;
    if (before < 0 && s.time >= 0) this.land();
    if (s.time < 0) return;
    this.deploy();
    for (const f of s.fronts) this.step(f, dt);
    this.bleed();
    if (s.fronts.every((f) => f.phase === 'sailing' && f.sailed >= RAID.sailTime)) this.end();
  }

  // ---------- arrival ----------
  private sight() {
    const s = this.state;
    const spec = difficulty.spec;
    const rival = spec.raids ? this.game.rivals.raider(RAID_START_STAGE) : null;
    const size = rival && RAID_SIZE[rival.stage];
    const byLand = !!rival?.bordering;
    const sites = !rival || !size ? [] : byLand ? crossings(rival, size.fronts) : landingSites(this.game, size.fronts, rival);
    if (!rival || !size || !sites.length || this.game.boons.turnBack()) {
      s.next = this.interval();
      return;
    }
    const kind = this.chooseKind(rival);
    const goal = ENEMY_ATTACK[kind];
    const raiders = Math.max(sites.length, Math.round(size.raiders * spec.raidSize));
    const band = Math.max(1, Math.round(raiders / sites.length));
    s.fronts = sites.map(([x, y, dx, dy]) => newFront(x, y, dx, dy, band, goal.burns(size.burns), goal.plunder));
    if (!byLand) for (const f of s.fronts) f.course = seaCourse(this.game, rival.mooring, [f.landX + f.dx, f.landY + f.dy]);
    Object.assign(s, { rival: rival.index, kind, byLand, conquered: false, time: -RAID.warning });
    const hint = this.game.count('barracks') ? '' : ' Build a Barracks to defend the island!';
    this.notify({ type: 'toast', text: `${sightedText(rival.name, kind, byLand, sites.length)}${hint}`, kind: 'error', quiet: true });
    this.notify({ type: 'raid', what: 'sighted' });
  }

  /** What the rival comes for, as the difficulty weighs it; only a strong rival tries to conquer. */
  private chooseKind(rival: Rival): AttackKind {
    const w = { ...difficulty.spec.attacks };
    if (rival.stage < CONQUEST_MIN_STAGE || rival.stage < this.game.stage - CONQUEST_MAX_GAP || this.game.tribute) w.conquest = 0;
    let roll = Math.random() * (w.raid + w.destroy + w.conquest);
    for (const k of ['raid', 'destroy', 'conquest'] as const) if ((roll -= w[k]) < 0) return k;
    return 'raid';
  }

  private land() {
    const s = this.state;
    const g = this.game.hoplites();
    s.mustered = g.count;
    s.strength = g.strength;
    this.game.boons.thinBands(s.fronts, !this.byLand);
    for (const f of s.fronts) {
      f.phase = 'ashore';
      const [x, y] = this.muster(f);
      Object.assign(f.squad, { x, y });
    }
    const arrived = this.byLand ? 'The enemy has crossed the border' : 'The raiders have landed';
    const aim = this.kind === 'conquest' ? 'they will march on your agora' : this.kind === 'destroy' ? 'they will burn your buildings' : 'they will pillage and burn';
    const text = g.count ? `${arrived}! ${g.count} hoplites march out to meet them.` : `${arrived}, and no hoplites stand in their way: ${aim}.`;
    this.notify({ type: 'toast', text, kind: 'error', quiet: true });
    this.notify({ type: 'raid', what: 'landed' });
  }

  /** Where the hoplites sent against a band set out from: the nearest manned barracks, or the agora. */
  private muster(f: RaidFront): [number, number] {
    let best: Building | undefined;
    let bestDist = Infinity;
    for (const b of this.game.buildings) {
      const d = (b.x - f.x) ** 2 + (b.y - f.y) ** 2;
      if (b.type === 'barracks' && b.assigned && d < bestDist) [best, bestDist] = [b, d];
    }
    best ??= this.game.buildings.find((b) => b.type === 'hall');
    return best ? [best.x, best.y] : [f.x, f.y];
  }

  /** The hoplites still standing split evenly among the bands still fighting; the larger bands get any left over. */
  private deploy() {
    const fighting = this.state.fronts.filter((f) => f.phase === 'ashore' && f.raiders > 0).sort((a, b) => b.raiders - a.raiders);
    for (const f of this.state.fronts) f.defenders = 0;
    const n = this.hoplites;
    const k = fighting.length;
    fighting.forEach((f, i) => (f.defenders = Math.floor(n / k) + (i < n % k ? 1 : 0)));
  }

  // ---------- each band ----------
  private step(f: RaidFront, dt: number) {
    f.vx = f.vy = f.squad.vx = f.squad.vy = 0;
    f.engaged = f.defenders > 0 && f.phase === 'ashore' && this.engage(f, dt);
    if (f.phase === 'sailing') f.sailed += dt;
    else if (f.phase === 'retreating') {
      if (march(f, f.landX, f.landY, RAID.speed, dt)) f.phase = 'sailing';
    } else if (f.phase === 'ashore') {
      if (f.engaged) this.fight(f, dt);
      else this.pillage(f, dt);
      if (f.raiders <= 0) {
        f.raiders = 0;
        f.phase = 'sailing';
      } else if (this.state.time >= RAID.shoreTime || this.done(f)) f.phase = 'retreating';
    }
  }

  /** The hoplites march on the band; true once they have closed with it. */
  private engage(f: RaidFront, dt: number) {
    return march(f.squad, f.x, f.y, RAID.hopliteSpeed, dt) || Math.hypot(f.x - f.squad.x, f.y - f.squad.y) < RAID.engageRange;
  }

  /** Both sides lose men in proportion to the other's strength. */
  private fight(f: RaidFront, dt: number) {
    const s = this.state;
    const hit = RAID.killRate * dt;
    const theirs = f.raiders * RAID.raiderStrength;
    const before = f.raiders;
    f.raiders = Math.max(0, f.raiders - f.defenders * s.strength * hit);
    this.game.boons.slain(before - f.raiders);
    s.wounds += Math.min(f.defenders, theirs * hit);
  }

  /** Each hoplite who falls was a citizen. */
  private bleed() {
    const s = this.state;
    while (s.wounds >= 1 && s.fallen < s.mustered) {
      s.wounds--;
      s.fallen++;
      this.game.pop = Math.max(0, this.game.pop - 1);
    }
  }

  /** The band has what it came for. */
  private done(f: RaidFront) {
    if (this.kind === 'conquest') return !!this.state.conquered;
    return f.plunder >= (f.plunderGoal ?? RAID.plunderGoal) && f.burned >= f.burnGoal;
  }

  private pillage(f: RaidFront, dt: number) {
    if (this.kind === 'conquest') {
      this.occupy(f, dt);
      return;
    }
    this.plunder(f, dt);
    const b = this.target(f);
    if (!b) {
      f.burned = f.burnGoal;
      return;
    }
    if (!march(f, b.x, b.y, RAID.speed, dt)) return;
    f.fire += dt;
    if (f.fire >= RAID.burnTime) this.burn(f, b);
  }

  /** March on the agora and hold it: held long enough, the island must pay tribute. */
  private occupy(f: RaidFront, dt: number) {
    const s = this.state;
    const hall = this.game.buildings.find((b) => b.type === 'hall');
    if (!hall || s.conquered || !march(f, hall.x, hall.y, RAID.speed, dt)) return;
    f.hold = (f.hold ?? 0) + dt;
    if (f.hold < TRIBUTE.holdTime) return;
    s.conquered = true;
    this.game.tribute = { rival: this.rival.index, left: TRIBUTE.paidTime };
  }

  /** Carry off a share of every stored good, less as the band thins out. */
  private plunder(f: RaidFront, dt: number) {
    const s = this.state;
    const share = Math.min((f.plunderGoal ?? RAID.plunderGoal) - f.plunder, RAID.plunderRate * dt * (f.raiders / f.landed));
    if (share <= 0) return;
    f.plunder += share;
    const k = share * this.game.bonuses.raidLootMult;
    for (const r of RESOURCE_IDS) {
      if (RESOURCES[r].intangible) continue;
      const take = this.game.res[r] * k;
      this.game.res[r] -= take;
      if (r === 'gold') s.gold += take;
      else s.stolen += take;
    }
  }

  /** The building the band means to burn: the nearest one standing (never the Agora). */
  private target(f: RaidFront): Building | null {
    if (f.burned >= f.burnGoal) return null;
    const current = f.target === null ? undefined : this.game.buildings.find((b) => b.id === f.target);
    if (current) return current;
    let best: Building | null = null;
    let bestDist = Infinity;
    for (const b of this.game.buildings) {
      const d = (b.x - f.x) ** 2 + (b.y - f.y) ** 2;
      if (b.type !== 'hall' && d < bestDist) [best, bestDist] = [b, d];
    }
    f.target = best?.id ?? null;
    f.fire = 0;
    return best;
  }

  private burn(f: RaidFront, b: Building) {
    this.game.removeBuilding(b);
    f.burned++;
    f.target = null;
    f.fire = 0;
    this.state.burned++;
    this.notify({ type: 'toast', text: `Raiders burned down a ${BUILDINGS[b.type].name}!`, kind: 'error', quiet: true });
    this.notify({ type: 'raid', what: 'burned', x: b.x, y: b.y });
  }

  // ---------- departure ----------
  private end() {
    const fronts = this.state.fronts;
    const landed = fronts.reduce((n, f) => n + f.landed, 0);
    const losses = landed ? fronts.reduce((n, f) => n + f.landed - f.raiders, 0) / landed : 0;
    const plunder = fronts.reduce((n, f) => n + f.plunder, 0) / fronts.length / RAID.plunderGoal + (this.state.conquered ? 1 : 0);
    this.game.rivals.afterRaid(this.rival, plunder, losses);
    this.notify({ type: 'toast', ...raidReport(this.state, this.rival.name, this.game.stage, losses) });
    this.notify({ type: 'raid', what: 'over' });
    this.state = idleRaid(this.interval());
  }

  private interval() {
    const [lo, hi] = RAID.interval;
    return (lo + Math.random() * (hi - lo)) * this.game.bonuses.raidIntervalMult * difficulty.spec.raidInterval;
  }
}

/** Walk toward a tile; true once there. */
function march(w: Walker, tx: number, ty: number, speed: number, dt: number) {
  const ddx = tx - w.x;
  const ddy = ty - w.y;
  const dist = Math.hypot(ddx, ddy);
  if (dist < ARRIVED) return true;
  const k = Math.min(1, (speed * dt) / dist);
  w.vx = (ddx * k) / dt;
  w.vy = (ddy * k) / dt;
  w.x += ddx * k;
  w.y += ddy * k;
  return false;
}

function newFront(x: number, y: number, dx: number, dy: number, raiders: number, burnGoal: number, plunderGoal: number): RaidFront {
  const squad = { x, y, vx: 0, vy: 0 };
  return { landX: x, landY: y, dx, dy, x, y, vx: 0, vy: 0, phase: 'approaching', raiders, landed: raiders, defenders: 0, squad, engaged: false, plunder: 0, plunderGoal, hold: 0, burned: 0, burnGoal, target: null, fire: 0, sailed: 0 };
}
