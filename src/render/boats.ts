// Harbor ships and fishing boats: moored most of the time, now and then out to sea and back.
import type { Game } from '../game/game';
import type { Building } from '../game/types';
import { ship } from './art/props';
import { iso, smoothstep, type DrawItem, type Scene } from './view';

/** Seconds of one round (moored, out to sea and back). */
const VOYAGE_PERIOD = { harbor: 70, fishery: 45 };
/** Furthest a boat sails from its mooring, in tiles. */
const MAX_ROOM = 7;
/** Boats moor just off the building's tile. */
const MOORING = 0.95;

/** The boat of a harbor or fishing hut, if it has one, as a depth-sorted draw item. */
export function boatItem(s: Scene, b: Building, groundY: number, t: number): DrawItem | null {
  if (b.type !== 'harbor' && b.type !== 'fishery') return null;
  const wd = s.game.waterDir(b.x, b.y);
  if (!wd) return null;
  const room = seaRoom(s.game, b, wd[0], wd[1]);
  const v = b.status === 'ok' ? voyage(b, t, room) : { dist: 0, back: false };
  const k = MOORING + v.dist;
  const bx = b.x + wd[0] * k;
  const by = b.y + wd[1] * k;
  const sp = iso(bx, by);
  const p = iso(b.x, b.y);
  const out = iso(wd[0], wd[1]).x;
  const flip = v.dist > 0 && (v.back ? out > 0 : out < 0);
  return {
    d: bx + by,
    x: bx,
    fn: () => {
      s.ctx.save();
      s.ctx.translate(sp.x, groundY - p.y + sp.y + 10);
      if (flip) s.ctx.scale(-1, 1);
      ship(s.ctx, 0, 0, t + b.id, b.type === 'harbor');
      s.ctx.restore();
    },
  };
}

/** How far (in tiles) the boat is from its mooring, and whether it is heading back. */
function voyage(b: Building, t: number, room: number): { dist: number; back: boolean } {
  const period = b.type === 'harbor' ? VOYAGE_PERIOD.harbor : VOYAGE_PERIOD.fishery;
  const ph = ((((t + b.id * 17.3) % period) + period) % period) / period;
  if (ph < 0.5 || room < 1) return { dist: 0, back: false };
  if (ph < 0.72) return { dist: room * smoothstep((ph - 0.5) / 0.22), back: false };
  if (ph < 0.78) return { dist: room, back: false };
  return { dist: room * (1 - smoothstep((ph - 0.78) / 0.22)), back: true };
}

/** Open water in front of a coastal building, in tiles (boats sail at most this far). */
function seaRoom(game: Game, b: Building, dx: number, dy: number) {
  let k = 1;
  while (k < MAX_ROOM && !game.isActive(b.x + dx * (k + 1), b.y + dy * (k + 1))) k++;
  return k - MOORING;
}
