// The player's expedition on the map: warships or a column of hoplites on the way, the battle at the rival's agora and the fires they set.
import { RIVAL } from '../game/defs';
import type { Expedition } from '../game/expeditions';
import type { Rival } from '../game/rivals';
import { alongPath } from '../game/seaRoutes';
import { fire, ship } from './art/props';
import { clashItem, type Casualties } from './battlefield';
import { MARCH_FRONT, clashSquads, screenFacing, squadsItem, type PlacedItem, type Squad } from './formations';
import type { PeopleSprites } from './sprites';
import { LAND_H, clamp, iso, type Scene } from './view';

/** Ships ride a little lower than the land's edge. */
const SHIP_DROP = 10;
/** Buildings set alight while the hoplites burn an island, and how high the flames start. */
const FIRES = 3;
const FIRE_RISE = 8;

/** Names the expedition's groups among the casualties. */
const KEY = 'expedition';

export function expeditionItems(s: Scene, people: PeopleSprites, casualties: Casualties, t: number): PlacedItem[] {
  const e = s.game.expeditions.current;
  const r = s.game.expeditions.rival;
  if (!e || !r) {
    casualties.forget(KEY);
    return [];
  }
  const soldiers = Math.ceil(e.soldiers);
  if (e.phase === 'outbound' || e.phase === 'homebound') {
    const k = clamp((e.time + s.lag) / e.travel, 0, 1);
    const { at, dir } = alongPath(e.phase === 'outbound' ? e.path : [...e.path].reverse(), k);
    if (!e.byLand) return [shipItem(s, at[0], at[1], iso(dir[0], dir[1]).x < 0, t)];
    const column: Squad = { kind: 'hoplite', count: soldiers, action: 'march', facing: screenFacing(dir[0], dir[1]) ?? 1, front: MARCH_FRONT };
    return [squadsItem(s, people, at[0], at[1], [column], t)];
  }
  // where they reached the island: across the border, or on the beach by the rival's harbor
  const [mx, my] = r.mooring;
  const [x, y] = e.byLand ? r.landfall : [(r.harbor.x + mx) / 2, (r.harbor.y + my) / 2];
  casualties.note(`${KEY}-hoplites`, soldiers, 'hoplite', x, y, s.now);
  casualties.note(`${KEY}-defenders`, Math.ceil(e.defenders), 'raider', x, y, s.now);
  const side = screenFacing(r.x - x, r.y - y) ?? 1;
  const items = [battleItem(s, people, e, x, y, side, t)];
  if (e.phase === 'sacking' && e.kind === 'destroy') items.push(...fireItems(s, r, e, t));
  return items;
}

/** The hoplites at the landing: fighting the island's defenders, or standing over it while they sack it. */
function battleItem(s: Scene, people: PeopleSprites, e: Expedition, x: number, y: number, side: 1 | -1, t: number): PlacedItem {
  const soldiers = Math.ceil(e.soldiers);
  if (e.phase !== 'fighting') return squadsItem(s, people, x, y, [{ kind: 'hoplite', count: soldiers, action: 'fight', facing: side, front: MARCH_FRONT }], t);
  const ranks = squadsItem(s, people, x, y, clashSquads(soldiers, Math.ceil(e.defenders), side), t);
  const ours = e.soldiers * e.strength;
  return clashItem(s, ranks, ours / (ours + e.defenders * RIVAL.defenderStrength || 1), side, t);
}

function fireItems(s: Scene, r: Rival, e: Expedition, t: number): PlacedItem[] {
  const k = clamp(e.time / 4, 0.3, 1);
  return r
    .buildings()
    .filter((o) => o.type !== 'hall' && o.type !== 'harbor')
    .slice(0, FIRES)
    .map((b) => {
      const p = iso(b.x, b.y);
      const gy = p.y - LAND_H;
      return { d: b.x + b.y + 0.5, x: b.x, px: p.x, py: gy, fn: () => fire(s.ctx, p.x, gy - FIRE_RISE, t, k) };
    });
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
