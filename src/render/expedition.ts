// The player's expedition on the map: warships or a column of hoplites on the way, the battle at the rival's agora and the fires they set.
import { alongPath } from '../game/expeditions';
import { fire, ship } from './art/props';
import type { PeopleSprites } from './sprites';
import { LAND_H, clamp, iso, type DrawItem, type Scene } from './view';

/** Most figures drawn on each side. */
const MAX_SHOWN = 5;
/** Where the figures stand around their spot, in pixels: front first. */
const RANKS: [number, number][] = [
  [5, 0],
  [10, 3.5],
  [9, -3.5],
  [15, 0.5],
  [14, 6],
];
/** Overland, the battle is fought on the land bridge this far beyond the rival's town, in tiles. */
const BRIDGE_OFFSET = 1.2;
/** Ships ride a little lower than the land's edge. */
const SHIP_DROP = 10;
/** Buildings set alight while the hoplites burn an island, and how high the flames start. */
const FIRES = 3;
const FIRE_RISE = 8;

type PlacedItem = DrawItem & { px: number; py: number };

export function expeditionItems(s: Scene, people: PeopleSprites, t: number): PlacedItem[] {
  const e = s.game.expeditions.current;
  const r = s.game.expeditions.rival;
  if (!e || !r) return [];
  const shown = Math.min(MAX_SHOWN, Math.ceil(e.soldiers));
  if (e.phase === 'outbound' || e.phase === 'homebound') {
    const k = clamp(e.time / e.travel, 0, 1);
    const { at, dir } = alongPath(e.phase === 'outbound' ? e.path : [...e.path].reverse(), k);
    if (e.byLand) return [bandItem(s, people, at[0], at[1], shown, 0, t)];
    return [shipItem(s, at[0], at[1], iso(dir[0], dir[1]).x < 0, t)];
  }
  // where they came ashore: on the bridge, clear of the town, or on the beach by the rival's harbor
  const [ux, uy] = r.towardPlayer;
  const [mx, my] = r.mooring;
  const [x, y] = e.byLand ? [r.x + ux * (r.radius + BRIDGE_OFFSET), r.y + uy * (r.radius + BRIDGE_OFFSET)] : [(r.harbor.x + mx) / 2, (r.harbor.y + my) / 2];
  const items = [bandItem(s, people, x, y, shown, e.phase === 'fighting' ? Math.min(MAX_SHOWN, Math.ceil(e.defenders)) : 0, t)];
  if (e.phase === 'sacking' && e.kind === 'destroy') {
    const k = clamp(e.time / 4, 0.3, 1);
    for (const b of r.buildings().filter((o) => o.type !== 'hall' && o.type !== 'harbor').slice(0, FIRES)) {
      const p = iso(b.x, b.y);
      const gy = p.y - LAND_H;
      items.push({ d: b.x + b.y + 0.5, x: b.x, px: p.x, py: gy, fn: () => fire(s.ctx, p.x, gy - FIRE_RISE, t, k) });
    }
  }
  return items;
}

/** Hoplites at tile (x, y), with the island's defenders facing them on their right. */
function bandItem(s: Scene, people: PeopleSprites, x: number, y: number, hoplites: number, defenders: number, t: number): PlacedItem {
  const p = iso(x, y);
  const gy = p.y - LAND_H;
  const order = RANKS.map((r, i) => i).sort((a, b) => RANKS[a][1] - RANKS[b][1]);
  const gap = defenders ? 2 : -RANKS[0][0];
  return {
    d: x + y + 0.45,
    x,
    px: p.x,
    py: gy,
    fn: () => {
      const zoom = s.cam.zoom * s.dpr;
      for (const i of order) {
        const [dx, dy] = RANKS[i];
        if (i < hoplites) people.drawHoplite(s.ctx, p.x - dx - gap, gy + dy, t, zoom);
        if (i < defenders) people.drawRaider(s.ctx, p.x + dx + gap, gy + dy, t, zoom);
      }
    },
  };
}

function shipItem(s: Scene, x: number, y: number, flip: boolean, t: number): PlacedItem {
  const p = iso(x, y);
  return {
    d: x + y,
    x,
    px: p.x,
    py: p.y,
    fn: () => {
      const { ctx } = s;
      ctx.save();
      ctx.translate(p.x, p.y + SHIP_DROP - LAND_H);
      if (flip) ctx.scale(-1, 1);
      ship(ctx, 0, 0, t, true, 'war');
      ctx.restore();
    },
  };
}
