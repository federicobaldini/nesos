// Attacks from the rival islands, by sea or across a land border: raiders sighted, landing in bands, the hoplites marching out against each band,
// pillage, fire or the taking of the agora, and the report when they leave.
import { BUILDINGS, ENEMY_ATTACK, RAID, RAID_SIZE, RAID_START_STAGE, RESOURCE_IDS, RESOURCES, TRIBUTE, type AttackKind, type Cost } from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import type { Point } from './island';
import { burnTarget, lootTarget, planRaid } from './raidPlanner';
import { raidReport, sightedText } from './raidReport';
import { seaCourse } from './seaRoutes';
import type { Rival } from './rivals';
import type { Building, GameEvent } from './types';
import { deployHoplites, fight, onFoot, pursue, wipeOut, type Blows } from './battle';
import { walkTo, type Walker } from './walkers';

export type FrontPhase = 'approaching' | 'ashore' | 'retreating' | 'sailing';

/** One band of raiders and its ship. */
export interface RaidFront extends Walker {
  /** Tile where the band lands (a beach, or the border), and the direction it came from: the open sea, or the rival's land. */
  landX: number;
  landY: number;
  dx: number;
  dy: number;
  phase: FrontPhase;
  /** The band broke under the hoplites and runs for its ship. */
  routed?: boolean;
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
  /** Hoplites mustered at the landing or sent since from the barracks, the strength of each, and how many have fallen. */
  mustered: number;
  strength: number;
  fallen: number;
  /** Seconds the barracks have spent readying the next hoplite. */
  training?: number;
  /** Fighting strength of each raider (older saves: the base strength). */
  foeStrength?: number;
  /** The rival the player last attacked, who raids next to pay them back. */
  avenger?: number;
  /** Part of a hoplite's life lost but not yet a whole one. */
  wounds: number;
  /** Goods and drachmae carried off and buildings burned, for the report when they leave. */
  stolen: number;
  /** What they carried off, good by good: it goes to their island's stores. */
  haul?: Cost;
  gold: number;
  burned: number;
}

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
  /** Fighting strength of each hoplite in the current raid. */
  get strength() {
    return this.state.strength;
  }
  get foeStrength() {
    return this.state.foeStrength ?? 1;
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
    const fronts = saved.fronts.map((f) => ({ ...f, vx: 0, vy: 0, target: null, fire: 0, engaged: false, squad: { x: (f.squad ?? f).x, y: (f.squad ?? f).y, vx: 0, vy: 0 } }));
    this.state = { ...saved, fronts };
  }
  toSave(): RaidState {
    return { ...this.state, fronts: this.state.fronts.map(({ route: _, ...f }) => ({ ...f, squad: { x: f.squad.x, y: f.squad.y, vx: 0, vy: 0 } })) };
  }

  tick(dt: number) {
    const s = this.state;
    if (this.game.stage < RAID_START_STAGE) return;
    if (!s.fronts.length) {
      s.next -= dt;
      // a cunning rival seizes the moment the player's hoplites sail away
      if (difficulty.spec.cunning && this.game.expeditions.away) s.next = Math.min(s.next, RAID.opportunity);
      if (s.next <= 0) this.sight();
      return;
    }
    const before = s.time;
    s.time += dt;
    if (before < 0 && s.time >= 0) this.land();
    if (s.time < 0) return;
    this.train(dt);
    deployHoplites(s.fronts, this.hoplites);
    for (const f of s.fronts) this.step(f, dt);
    this.bleed();
    if (s.fronts.every((f) => f.phase === 'sailing' && f.sailed >= RAID.sailTime)) this.end();
  }

  /** The player attacked `r`: a cunning rival pays it back soon. */
  retaliate(r: Rival) {
    if (!difficulty.spec.cunning || r.annexed) return;
    this.state.avenger = r.index;
    if (!this.state.fronts.length) this.state.next = Math.min(this.state.next, RAID.retaliation);
  }

  // ---------- arrival ----------
  private sight() {
    const s = this.state;
    const plan = planRaid(this.game, s.avenger);
    if (!plan || this.game.boons.turnBack()) {
      s.next = this.interval();
      return;
    }
    const { rival, kind, byLand, sites } = plan;
    const goal = ENEMY_ATTACK[kind];
    const burns = goal.burns(RAID_SIZE[rival.stage].burns);
    s.fronts = sites.map(([x, y, dx, dy]) => newFront(x, y, dx, dy, plan.band, burns, goal.plunder));
    if (!byLand) for (const f of s.fronts) f.course = seaCourse(this.game, rival.mooring, [f.landX + f.dx, f.landY + f.dy]);
    Object.assign(s, { rival: rival.index, kind, byLand, conquered: false, time: -RAID.warning, foeStrength: plan.strength, avenger: undefined, training: 0, haul: {} });
    rival.away = plan.band * sites.length;
    const hint = this.game.count('barracks') ? '' : ' Build a Barracks to defend the island!';
    const text = `${sightedText(rival.name, kind, byLand, sites.length)} About ${plan.band * sites.length} raiders.${hint}`;
    this.notify({ type: 'toast', text, kind: 'error', quiet: true });
    this.notify({ type: 'raid', what: 'sighted' });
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

  /** The barracks keep arming men while the raid goes on: one more hoplite takes the field each `trainTime`, up to the places they have staffed. */
  private train(dt: number) {
    const s = this.state;
    if (this.hoplites >= this.game.hoplites().count) {
      s.training = 0;
      return;
    }
    s.training = (s.training ?? 0) + dt;
    if (s.training < RAID.trainTime * this.game.bonuses.reinforceMult) return;
    s.training = 0;
    s.mustered++;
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

  // ---------- each band ----------
  private step(f: RaidFront, dt: number) {
    f.vx = f.vy = f.squad.vx = f.squad.vy = 0;
    f.engaged = f.defenders > 0 && onFoot(f) && this.engage(f, dt);
    if (f.phase === 'sailing') f.sailed += dt;
    else if (f.phase === 'retreating') this.retreat(f, dt);
    else if (f.phase === 'ashore') this.holdGround(f, dt);
  }

  /** A band ashore fights the hoplites on it, or goes about its business; it breaks once too many have fallen. */
  private holdGround(f: RaidFront, dt: number) {
    if (f.engaged) this.struck(fight(f, this.state.strength, this.foeStrength, dt));
    else this.pillage(f, dt);
    if (f.raiders <= 0) wipeOut(f);
    else if (f.engaged && f.raiders < f.landed * RAID.routShare) this.rout(f);
    else if (this.state.time >= RAID.shoreTime || this.done(f)) f.phase = 'retreating';
  }

  /** Back to the ship, the hoplites cutting down any they catch. */
  private retreat(f: RaidFront, dt: number) {
    if (f.engaged) this.struck(pursue(f, this.state.strength, dt));
    if (f.raiders <= 0) wipeOut(f);
    else if (walkTo(this.game, f, f.landX, f.landY, f.routed ? RAID.fleeSpeed : RAID.speed, dt)) f.phase = 'sailing';
  }

  private rout(f: RaidFront) {
    const first = !this.state.fronts.some((o) => o.routed);
    f.routed = true;
    f.phase = 'retreating';
    if (!first) return;
    const where = this.byLand ? 'back across the border' : 'for their ships';
    this.notify({ type: 'toast', text: `The raiders break and run ${where}!`, kind: 'good', quiet: true });
  }

  /** The hoplites march on the band; true once they have closed with it. */
  private engage(f: RaidFront, dt: number) {
    return walkTo(this.game, f.squad, f.x, f.y, RAID.hopliteSpeed, dt) || Math.hypot(f.x - f.squad.x, f.y - f.squad.y) < RAID.engageRange;
  }

  /** Raiders slain feed the boons; hoplites' wounds add up until one falls. */
  private struck(blows: Blows) {
    this.game.boons.slain(blows.slain);
    this.state.wounds += blows.wounds;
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
    if (f.plunder < (f.plunderGoal ?? RAID.plunderGoal)) {
      this.raidStores(f, dt);
      return;
    }
    const b = this.target(f);
    if (!b) {
      f.burned = f.burnGoal;
      return;
    }
    if (!walkTo(this.game, f, b.x, b.y, RAID.speed, dt)) return;
    f.fire += dt;
    if (f.fire >= RAID.burnTime) this.burn(f, b);
  }

  /** March on the agora and hold it: held long enough, the island must pay tribute. */
  private occupy(f: RaidFront, dt: number) {
    const s = this.state;
    const hall = this.game.buildings.find((b) => b.type === 'hall');
    if (!hall || s.conquered || !walkTo(this.game, f, hall.x, hall.y, RAID.speed, dt)) return;
    f.hold = (f.hold ?? 0) + dt;
    if (f.hold < TRIBUTE.holdTime) return;
    s.conquered = true;
    this.game.tribute = { rival: this.rival.index, left: TRIBUTE.paidTime };
  }

  /** March on the nearest store and empty it. */
  private raidStores(f: RaidFront, dt: number) {
    const store = lootTarget(this.game, f.x, f.y);
    if (!store || walkTo(this.game, f, store.x, store.y, RAID.speed, dt)) this.plunder(f, dt);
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
      s.haul ??= {};
      s.haul[r] = (s.haul[r] ?? 0) + take;
      if (r === 'gold') s.gold += take;
      else s.stolen += take;
    }
  }

  /** The building the band means to burn, chosen once and kept until it falls. */
  private target(f: RaidFront): Building | null {
    if (f.burned >= f.burnGoal) return null;
    const current = f.target === null ? undefined : this.game.buildings.find((b) => b.id === f.target);
    if (current) return current;
    const best = burnTarget(this.game, f.x, f.y);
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
    this.rival.raidReturned(this.state.haul ?? {}, fronts.reduce((n, f) => n + f.landed - f.raiders, 0));
    this.notify({ type: 'toast', ...raidReport(this.state, this.rival.name, this.game.stage, losses) });
    this.notify({ type: 'raid', what: 'over' });
    this.state = idleRaid(this.interval());
  }

  private interval() {
    const [lo, hi] = RAID.interval;
    return (lo + Math.random() * (hi - lo)) * this.game.bonuses.raidIntervalMult * difficulty.spec.raidInterval;
  }
}

function newFront(x: number, y: number, dx: number, dy: number, raiders: number, burnGoal: number, plunderGoal: number): RaidFront {
  const squad = { x, y, vx: 0, vy: 0 };
  return { landX: x, landY: y, dx, dy, x, y, vx: 0, vy: 0, phase: 'approaching', raiders, landed: raiders, defenders: 0, squad, engaged: false, plunder: 0, plunderGoal, hold: 0, burned: 0, burnGoal, target: null, fire: 0, sailed: 0 };
}
