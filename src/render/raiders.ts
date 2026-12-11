// Raids on the map: raider ships sailing over from a rival island and back, the bands ashore, the hoplites marching out to fight them and buildings on fire.
import { RAID } from '../game/defs';
import type { Point } from '../game/island';
import type { RaidFront } from '../game/raids';
import type { Walker } from '../game/walkers';
import { alongPath } from '../game/seaRoutes';
import { fire, ship } from './art/props';
import type { PeopleSprites } from './sprites';
import { LAND_H, clamp, iso, type DrawItem, type Scene } from './view';

/** Share of the crossing over which a ship fades in as it puts out from its harbor, and out as it reaches home. */
const FADE_SHARE = 0.08;
/** Ships run aground just off the beach. */
const MOORING = 0.95;
/** Ships ride a little lower than the land's edge. */
const SHIP_DROP = 10;
/** Where the figures of a band stand around its spot, in pixels: front first. */
const RANKS: [number, number][] = [
  [5, 0],
  [10, 3.5],
  [9, -3.5],
  [15, 0.5],
  [14, 6],
];
/** Gap between the two lines when they fight, in pixels. */
const FRONT_GAP = 2;
/** Flames rise from partway up the building, not from its foot. */
const FIRE_RISE = 8;

type PlacedItem = DrawItem & { px: number; py: number };

/** Draw items for every raid band, its ship, the hoplites facing it and the fire it set. */
export function raidItems(s: Scene, people: PeopleSprites, t: number): PlacedItem[] {
  const items: PlacedItem[] = [];
  const overland = s.game.raids.byLand;
  for (const f of s.game.raids.fronts) {
    const boat = overland ? marchItem(s, people, f, t) : shipItem(s, f, t);
    if (boat) items.push(boat);
    if (f.phase === 'ashore' || f.phase === 'retreating') items.push(bandItem(s, people, f, t, ...ahead(s, f)));
    if (f.phase === 'ashore' && f.defenders > 0) items.push(squadItem(s, people, f, t));
    const flames = fireItem(s, f, t);
    if (flames) items.push(flames);
  }
  return items;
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

/** An army coming overland: marching from the rival's agora to the border, or home again. */
function marchItem(s: Scene, people: PeopleSprites, f: RaidFront, t: number): PlacedItem | null {
  const k = shipDistance(s, f);
  if (f.phase !== 'approaching' && f.phase !== 'sailing') return null;
  const alpha = clamp((1 - k) / FADE_SHARE, 0, 1);
  if (alpha <= 0) return null;
  const home = s.game.raids.rival;
  const x = f.landX + (home.x - f.landX) * k;
  const y = f.landY + (home.y - f.landY) * k;
  const band = bandItem(s, people, f, t, x, y);
  return {
    ...band,
    fn: () => {
      s.ctx.globalAlpha = alpha;
      band.fn();
      s.ctx.globalAlpha = 1;
    },
  };
}

/** Figures from the front ranks back, the back ones first so those in front overlap them. */
const DRAW_ORDER = RANKS.map((r, i) => i).sort((a, b) => RANKS[a][1] - RANKS[b][1]);

/** How far apart the two sides stand from a band's spot: a narrow gap while they fight, centred on it otherwise. */
const sideGap = (f: RaidFront) => (f.engaged ? FRONT_GAP : -RANKS[0][0]);

type DrawFigure = (x: number, y: number, zoom: number) => void;

/** Up to five figures in ranks at tile (x, y), on the right of the spot (side 1) or mirrored on its left (side -1). */
function ranksItem(s: Scene, x: number, y: number, count: number, side: 1 | -1, gap: number, draw: DrawFigure): PlacedItem {
  const p = iso(x, y);
  const gy = p.y - LAND_H;
  const shown = Math.min(RANKS.length, count);
  return {
    d: x + y + 0.45,
    x,
    px: p.x,
    py: gy,
    fn: () => {
      const zoom = s.cam.zoom * s.dpr;
      for (const i of DRAW_ORDER) if (i < shown) draw(p.x + side * (RANKS[i][0] + gap), gy + RANKS[i][1], zoom);
    },
  };
}

/** The raiders at tile (x, y), facing the hoplites on their left once they fight. */
function bandItem(s: Scene, people: PeopleSprites, f: RaidFront, t: number, x: number, y: number) {
  return ranksItem(s, x, y, Math.ceil(f.raiders), 1, sideGap(f), (px, py, z) => people.drawRaider(s.ctx, px, py, t, z));
}

/** The hoplites sent against a band: marching out from the barracks, then lined up on its left. */
function squadItem(s: Scene, people: PeopleSprites, f: RaidFront, t: number) {
  const [x, y] = ahead(s, f.squad);
  return ranksItem(s, x, y, f.defenders, -1, sideGap(f), (px, py, z) => people.drawHoplite(s.ctx, px, py, t, z));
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
