// Boons seen on the map: Talos wading around the island, and a foundry burning at the Limping Forge.
import { landRadius } from '../game/landGrowth';
import { CENTER } from '../game/island';
import { fire } from './art/props';
import { drawTalos } from './art/talos';
import { LAND_H, inView, iso, type DrawItem, type Scene } from './view';

/** Radians a second Talos walks around the island. */
const TALOS_PACE = 0.025;
/** Talos wades this many tiles off the shore, and never further out than this ring. */
const TALOS_OFFSHORE = 1.5;
const TALOS_MAX_RING = 21;
/** Flames rise from partway up the foundry, not from its foot. */
const FIRE_RISE = 8;
/** Pixels the flames and smoke reach above the foundry. */
const FLAME_REACH = 60;
/** Pixels Talos reaches above and beside his feet, for the visibility check. */
const TALOS_REACH = 90;

type PlacedItem = DrawItem & { px: number; py: number };

export class BoonEffects {
  private angle = 0;
  private last = 0;

  constructor(private s: Scene) {}

  items(t: number): PlacedItem[] {
    const out: PlacedItem[] = [];
    const flames = this.forgeFire(t);
    if (flames) out.push(flames);
    const talos = this.talos(t);
    if (talos) out.push(talos);
    return out;
  }

  private forgeFire(t: number): PlacedItem | null {
    const { game } = this.s;
    const burning = game.boons.events.burning;
    const b = burning && game.buildings.find((o) => o.id === burning.id);
    if (!b) return null;
    const p = iso(b.x, b.y);
    const gy = p.y - LAND_H;
    if (!inView(this.s, p.x, gy, FLAME_REACH, 0)) return null;
    return { d: b.x + b.y + 0.5, x: b.x, px: p.x, py: gy, fn: () => fire(this.s.ctx, p.x, gy - FIRE_RISE, t, 1) };
  }

  private talos(t: number): PlacedItem | null {
    const { game } = this.s;
    const dt = Math.max(0, t - this.last);
    this.last = t;
    if (!game.boons.has('talos')) return null;
    const awake = game.boons.events.talosAwake;
    if (awake) this.angle += dt * TALOS_PACE;
    const r = Math.min(TALOS_MAX_RING, landRadius(game, game.stage) + TALOS_OFFSHORE);
    const x = CENTER + Math.cos(this.angle) * r;
    const y = CENTER + Math.sin(this.angle) * r;
    const p = iso(x, y);
    if (!inView(this.s, p.x, p.y, TALOS_REACH, 0)) return null;
    // walking anticlockwise: the tangent's screen direction tells which way he faces
    const ahead = iso(x - Math.sin(this.angle), y + Math.cos(this.angle));
    const flip = ahead.x < p.x;
    return { d: x + y, x, px: p.x, py: p.y, fn: () => drawTalos(this.s.ctx, p.x, p.y, t, awake, flip) };
  }
}
