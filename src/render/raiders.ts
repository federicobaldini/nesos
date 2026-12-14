// Raids on the map: raider ships sailing over from a rival island and back, the bands ashore in ranks,
// the hoplites marching out to fight or chase them, the fallen and buildings on fire.
import { RAID } from '../game/defs';
import type { Point } from '../game/island';
import type { RaidFront } from '../game/raids';
import type { Walker } from '../game/walkers';
import { alongPath } from '../game/seaRoutes';
import { fire, ship } from './art/props';
import { clashItem, type Casualties } from './battlefield';
import { CLASH_GAP, MARCH_FRONT, clashSquads, screenFacing, squadsItem, type PlacedItem, type Squad } from './formations';
import type { PeopleSprites } from './sprites';
import { LAND_H, clamp, iso, type Scene } from './view';

/** Share of the crossing over which a ship fades in as it puts out from its harbor, and out as it reaches home. */
const FADE_SHARE = 0.08;
/** Ships run aground just off the beach. */
const MOORING = 0.95;
/** Ships ride a little lower than the land's edge. */
const SHIP_DROP = 10;
/** Flames rise from partway up the building, not from its foot. */
const FIRE_RISE = 8;
/** Hoplites this far from their band, in tiles, show which side they came from: closer, the side is kept. */
const SIDE_FROM = 0.15;
/** A band on the run is drawn ahead of the hoplites cutting it down: its rearmost file just past the clash. */
const FLEEING_FRONT = CLASH_GAP + 2 * MARCH_FRONT;
const KEY = 'raid';

/** Which way each band and the hoplites against it last faced, so they keep facing it while standing still. */
interface Facing {
  band: 1 | -1;
  squad: 1 | -1;
}

export class RaidLayer {
  private facing: Facing[] = [];

  constructor(
    private s: Scene,
    private people: PeopleSprites,
    private casualties: Casualties,
  ) {}

  items(t: number): PlacedItem[] {
    const raids = this.s.game.raids;
    if (!raids.fronts.length) {
      this.facing = [];
      this.casualties.forget(KEY);
      return [];
    }
    const items: PlacedItem[] = [];
    raids.fronts.forEach((f, i) => this.frontItems(f, i, t, items));
    this.noteFallenHoplites();
    return items;
  }

  private frontItems(f: RaidFront, i: number, t: number, items: PlacedItem[]) {
    const s = this.s;
    const boat = s.game.raids.byLand ? this.marchItem(f, t) : shipItem(s, f, t);
    if (boat) items.push(boat);
    if (f.phase !== 'approaching') this.casualties.note(`${KEY}${i}`, Math.ceil(f.raiders), 'raider', f.x, f.y, s.islandNow);
    if (f.phase === 'ashore' || f.phase === 'retreating') items.push(...this.bandItems(f, i, t));
    const flames = fireItem(s, f, t);
    if (flames) items.push(flames);
  }

  /** Hoplites who fell this frame lie where their squad is fighting. */
  private noteFallenHoplites() {
    const raids = this.s.game.raids;
    const at = raids.fronts.find((f) => f.engaged)?.squad;
    this.casualties.note(`${KEY}-hoplites`, raids.hoplites, 'hoplite', at?.x ?? 0, at?.y ?? 0, this.s.islandNow);
  }

  /** The band, and the hoplites sent against it: apart on the march, or locked together in a fight or a chase. */
  private bandItems(f: RaidFront, i: number, t: number): PlacedItem[] {
    const face = this.updateFacing(f, i);
    const [x, y] = ahead(this.s, f);
    const raiders = Math.ceil(f.raiders);
    const bandAction = f.vx || f.vy ? 'march' : 'fight';
    if (!f.engaged) {
      const band: Squad = { kind: 'raider', count: raiders, action: bandAction, facing: face.band, front: MARCH_FRONT };
      const items = [squadsItem(this.s, this.people, x, y, [band], t)];
      if (f.defenders > 0 && f.phase === 'ashore') items.push(this.squadItem(f, face.squad, t));
      return items;
    }
    const squads = clashSquads(f.defenders, raiders, face.squad);
    if (f.phase === 'retreating') Object.assign(squads[1], { action: 'march', facing: face.squad, front: FLEEING_FRONT });
    return [this.clashItem(f, x, y, squads, face.squad, t)];
  }

  private updateFacing(f: RaidFront, i: number): Facing {
    const face = (this.facing[i] ??= { band: -1, squad: 1 });
    if (f.engaged) {
      const apart = Math.hypot(f.x - f.squad.x, f.y - f.squad.y) > SIDE_FROM;
      if (apart) face.squad = screenFacing(f.x - f.squad.x, f.y - f.squad.y) ?? face.squad;
      face.band = f.phase === 'retreating' ? face.squad : face.squad === 1 ? -1 : 1;
      return face;
    }
    face.band = screenFacing(f.vx, f.vy) ?? face.band;
    face.squad = screenFacing(f.squad.vx, f.squad.vy) ?? face.squad;
    return face;
  }

  /** Hoplites marching out from the barracks against a band. */
  private squadItem(f: RaidFront, facing: 1 | -1, t: number) {
    const [x, y] = ahead(this.s, f.squad);
    const squad: Squad = { kind: 'hoplite', count: f.defenders, action: 'march', facing, front: MARCH_FRONT };
    return squadsItem(this.s, this.people, x, y, [squad], t);
  }

  /** Both sides at the band's spot, weighed by their strength. */
  private clashItem(f: RaidFront, x: number, y: number, squads: Squad[], side: 1 | -1, t: number): PlacedItem {
    const ours = f.defenders * this.s.game.raids.strength;
    const share = ours / (ours + f.raiders * this.s.game.raids.foeStrength || 1);
    return clashItem(this.s, squadsItem(this.s, this.people, x, y, squads, t), share, side, t);
  }

  /** An army coming overland: marching from the rival's agora to the border, or home again. */
  private marchItem(f: RaidFront, t: number): PlacedItem | null {
    const s = this.s;
    const k = shipDistance(s, f);
    if (f.phase !== 'approaching' && f.phase !== 'sailing') return null;
    const alpha = clamp((1 - k) / FADE_SHARE, 0, 1);
    if (alpha <= 0 || !Math.ceil(f.raiders)) return null;
    const home = s.game.raids.rival;
    const x = f.landX + (home.x - f.landX) * k;
    const y = f.landY + (home.y - f.landY) * k;
    const inbound = f.phase === 'approaching';
    const facing = screenFacing(inbound ? f.landX - home.x : home.x - f.landX, inbound ? f.landY - home.y : home.y - f.landY) ?? -1;
    const band = squadsItem(s, this.people, x, y, [{ kind: 'raider', count: Math.ceil(f.raiders), action: 'march', facing, front: MARCH_FRONT }], t);
    return {
      ...band,
      fn: () => {
        s.ctx.globalAlpha = alpha;
        band.fn();
        s.ctx.globalAlpha = 1;
      },
    };
  }
}

/** Where a walker will be once the simulation catches up with the frame. */
function ahead(s: Scene, w: Walker): [number, number] {
  return [w.x + w.vx * s.lag, w.y + w.vy * s.lag];
}

/** Share of the crossing still between the ship and its beach: 1 at the rival's harbor, 0 run aground. */
function shipDistance(s: Scene, f: RaidFront) {
  if (f.phase === 'approaching') return clamp((s.game.raids.landingIn - s.lag) / RAID.warning, 0, 1);
  if (f.phase === 'sailing') return Math.min(1, (f.sailed + s.lag) / RAID.sailTime);
  return 0;
}

function shipItem(s: Scene, f: RaidFront, t: number): PlacedItem | null {
  const k = shipDistance(s, f);
  const alpha = clamp((1 - k) / FADE_SHARE, 0, 1);
  if (alpha <= 0) return null;
  const beach: Point = [f.landX + f.dx * MOORING, f.landY + f.dy * MOORING];
  const course = f.course ?? [s.game.raids.rival.mooring, beach];
  const { at, dir } = alongPath(course, 1 - k);
  const [bx, by] = at;
  const p = iso(bx, by);
  // the prow points right, and the course runs out to the beach: turn it toward where the ship is heading
  const ahead = iso(dir[0], dir[1]).x;
  const flip = f.phase === 'sailing' ? ahead > 0 : ahead < 0;
  return {
    d: bx + by,
    x: bx,
    px: p.x,
    py: p.y,
    fn: () => {
      const { ctx } = s;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y + SHIP_DROP - LAND_H);
      if (flip) ctx.scale(-1, 1);
      ship(ctx, 0, 0, t, true, 'raider');
      ctx.restore();
    },
  };
}

/** Flames on the building a band is setting alight, growing until it burns down. */
function fireItem(s: Scene, f: RaidFront, t: number): PlacedItem | null {
  if (f.target === null || f.fire <= 0) return null;
  const b = s.game.buildings.find((o) => o.id === f.target);
  if (!b) return null;
  const p = iso(b.x, b.y);
  const gy = p.y - LAND_H;
  const k = clamp(f.fire / RAID.burnTime, 0.3, 1);
  return { d: b.x + b.y + 0.5, x: b.x, px: p.x, py: gy, fn: () => fire(s.ctx, p.x, gy - FIRE_RISE, t, k) };
}
