// A siege on a rival island: the player's squads and the defenders moving through the town and fighting, the buildings
// being burned, the bar of the agora being held, and the fallen.
import { EXPEDITION, RIVAL } from '../game/defs';
import type { Expedition } from '../game/expeditions';
import { rivalStrength } from '../game/raidPlanner';
import type { Rival } from '../game/rivals';
import type { Squad as FieldSquad, SiegeState } from '../game/siege';
import { tileCoords } from '../game/types';
import { fire } from './art/props';
import { clashItem, type Casualties } from './battlefield';
import { MARCH_FRONT, screenFacing, squadsItem, type PlacedItem, type Squad } from './formations';
import type { PeopleSprites, SoldierKind } from './sprites';
import { LAND_H, clamp, iso, type Scene } from './view';

/** Names the siege's squads among the casualties. */
const KEY = 'siege';
/** Flames rise from partway up the building, not from its foot. */
const FIRE_RISE = 8;
/** A squad works at a building from this near it, in tiles. */
const AT_WORK = 1.5;
/** The bar over the agora while the hoplites hold it: size and height above the ground, in pixels. */
const HOLD_BAR = { w: 44, h: 4, rise: 64 };
const HOLD_COLOR = '#9e2f2a';

/** What every squad of the siege is drawn against. */
interface Field {
  s: Scene;
  people: PeopleSprites;
  siege: SiegeState;
  r: Rival;
  /** Fighting strength of one hoplite and of one defender. */
  ours: number;
  theirs: number;
  t: number;
}

export function siegeItems(s: Scene, people: PeopleSprites, casualties: Casualties, e: Expedition, r: Rival, t: number): PlacedItem[] {
  const siege = e.siege;
  if (!siege) return [];
  const field: Field = { s, people, siege, r, ours: e.strength, theirs: rivalStrength(RIVAL.defenderStrength, r.stage), t };
  const items: PlacedItem[] = [];
  for (const a of siege.attackers) {
    casualties.note(`${KEY}a${a.id}`, Math.ceil(a.men), 'hoplite', a.x, a.y, s.now);
    items.push(squadItem(field, a, 'hoplite', siege.defenders));
    if (e.kind === 'destroy') {
      const flames = fireItem(s, a, t);
      if (flames) items.push(flames);
    }
  }
  for (const d of siege.defenders) {
    casualties.note(`${KEY}d${d.id}`, Math.ceil(d.men), 'raider', d.x, d.y, s.now);
    items.push(squadItem(field, d, 'raider', siege.attackers));
  }
  casualties.sweep(KEY, s.now);
  if (e.kind === 'conquest' && siege.hold > 0) items.push(holdItem(s, r, siege.hold / EXPEDITION.holdTime));
  return items;
}

/** One squad in ranks: striking at its foe, on the march, or at work on a building. */
function squadItem(f: Field, q: FieldSquad, kind: SoldierKind, enemies: FieldSquad[]) {
  const { s, t } = f;
  const foe = q.foe === null ? undefined : enemies.find((o) => o.id === q.foe);
  const x = q.x + q.vx * s.lag;
  const y = q.y + q.vy * s.lag;
  const moving = q.vx !== 0 || q.vy !== 0;
  const facing = (foe ? screenFacing(foe.x - q.x, foe.y - q.y) : moving ? screenFacing(q.vx, q.vy) : null) ?? restingFacing(q, kind, f);
  const squad: Squad = { kind, count: Math.ceil(q.men), action: moving && !foe ? 'march' : 'fight', facing, front: MARCH_FRONT };
  const ranks = squadsItem(s, f.people, x, y, [squad], t);
  if (!foe || kind !== 'hoplite') return ranks;
  const ours = q.men * f.ours;
  return clashItem(s, ranks, ours / (ours + foe.men * f.theirs || 1), facing, t);
}

/** A squad standing still faces the building it works at, or the agora. */
function restingFacing(q: FieldSquad, kind: SoldierKind, f: Field): 1 | -1 {
  const [tx, ty] = q.goal !== null ? tileCoords(q.goal) : kind === 'hoplite' ? [f.r.x, f.r.y] : f.siege.landing;
  return screenFacing(tx - q.x, ty - q.y) ?? 1;
}

/** Flames on the building a squad is setting alight, growing until it falls. */
function fireItem(s: Scene, q: FieldSquad, t: number): PlacedItem | null {
  if (q.goal === null || q.work <= 0) return null;
  const [bx, by] = tileCoords(q.goal);
  if (Math.hypot(bx - q.x, by - q.y) > AT_WORK) return null;
  const p = iso(bx, by);
  const gy = p.y - LAND_H;
  const k = clamp(q.work / EXPEDITION.burnTime, 0.3, 1);
  return { d: bx + by + 0.5, x: bx, px: p.x, py: gy, fn: () => fire(s.ctx, p.x, gy - FIRE_RISE, t, k) };
}

/** How long the hoplites have held the agora, as a bar over it. */
function holdItem(s: Scene, r: Rival, share: number): PlacedItem {
  const p = iso(r.x, r.y);
  const left = p.x - HOLD_BAR.w / 2;
  const top = p.y - LAND_H - HOLD_BAR.rise;
  return {
    d: r.x + r.y + 1,
    x: r.x,
    px: p.x,
    py: top,
    fn: () => {
      const { ctx } = s;
      ctx.fillStyle = 'rgba(30,22,16,0.6)';
      ctx.fillRect(left - 1, top - 1, HOLD_BAR.w + 2, HOLD_BAR.h + 2);
      ctx.fillStyle = '#e8dcc4';
      ctx.fillRect(left, top, HOLD_BAR.w, HOLD_BAR.h);
      ctx.fillStyle = HOLD_COLOR;
      ctx.fillRect(left, top, HOLD_BAR.w * clamp(share, 0, 1), HOLD_BAR.h);
    },
  };
}
