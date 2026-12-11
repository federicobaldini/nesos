// The player's expedition on the map: a fleet of warships or a column of squads on the way there and back, and the siege once ashore.
import { EXPEDITION } from '../game/defs';
import type { Expedition } from '../game/expeditions';
import type { Point } from '../game/island';
import { alongPath, pathLength } from '../game/seaRoutes';
import { ship } from './art/props';
import type { Casualties } from './battlefield';
import { MARCH_FRONT, screenFacing, squadsItem, type PlacedItem } from './formations';
import { siegeItems } from './siegeView';
import type { PeopleSprites } from './sprites';
import { LAND_H, clamp, iso, type Scene } from './view';

/** Ships ride a little lower than the land's edge. */
const SHIP_DROP = 10;
/** Tiles between one ship of the fleet, or one squad of the column, and the next. */
const SPACING = 1.4;

export function expeditionItems(s: Scene, people: PeopleSprites, casualties: Casualties, t: number): PlacedItem[] {
  const e = s.game.expeditions.current;
  const r = s.game.expeditions.rival;
  if (!e || !r) return [];
  if (e.phase === 'outbound' || e.phase === 'homebound') return travelItems(s, people, e, t);
  return siegeItems(s, people, casualties, e, r, t);
}

/** One ship, or one squad marching overland, for each squad of the army, strung out along the way. */
function travelItems(s: Scene, people: PeopleSprites, e: Expedition, t: number): PlacedItem[] {
  const path = e.phase === 'outbound' ? e.path : [...e.path].reverse();
  const length = Math.max(1, pathLength(path));
  const k = clamp((e.time + s.lag) / e.travel, 0, 1);
  const men = Math.ceil(e.soldiers);
  const squads = Math.max(1, Math.ceil(men / EXPEDITION.squadSize));
  const items: PlacedItem[] = [];
  for (let i = 0; i < squads; i++) {
    const { at, dir } = alongPath(path, clamp(k - (i * SPACING) / length, 0, 1));
    const count = Math.min(EXPEDITION.squadSize, men - i * EXPEDITION.squadSize);
    items.push(e.byLand ? columnItem(s, people, at, dir, count, t) : shipItem(s, at, iso(dir[0], dir[1]).x < 0, t));
  }
  return items;
}

function columnItem(s: Scene, people: PeopleSprites, at: Point, dir: Point, count: number, t: number) {
  return squadsItem(s, people, at[0], at[1], [{ kind: 'hoplite', count, action: 'march', facing: screenFacing(dir[0], dir[1]) ?? 1, front: MARCH_FRONT }], t);
}

function shipItem(s: Scene, at: Point, flip: boolean, t: number): PlacedItem {
  const [x, y] = at;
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
