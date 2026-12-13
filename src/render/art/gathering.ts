// Art for the buildings that work the wild land: woodcutter, quarry and mine.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, shade, poly, diamond, box, gable, leftRect, rightRect, circle, groundShadow, wall, door, line, drum, disc, type Ctx } from './primitives';
import { woodpile } from './props';

/** Chopping block with a double-bladed bronze axe sunk in it. */
function choppingBlock(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 4, 3.6, 4.5, '#8a5a34');
  disc(ctx, x, y - 4.5, 2.8, '#e0b57c');
  line(ctx, 1.4, PAL.woodDark, [x - 0.5, y - 7, x + 8, y - 12]);
  // one blade in the wood, the other up
  poly(ctx, [x - 3, y - 4.4, x + 1.6, y - 4.4, x, y - 7.2, x + 1.4, y - 10.6, x - 3.2, y - 9.8, x - 1, y - 7], '#b9863f');
}

function drawWoodcutter(ctx: Ctx, x: number, y: number) {
  // plastered hut under roof tiles, the season's logs stacked beside it, a chopping block out front
  groundShadow(ctx, x, y, 0.75);
  wall(ctx, x - 3, y - 6, 0.44, 12, PAL.plasterWarm);
  door(ctx, x - 3, y - 6, 0.44, 0.5);
  gable(ctx, x - 3, y - 18, 0.53, 8, PAL.terracotta, PAL.plasterWarm);
  woodpile(ctx, x + 8, y + 10, 3, 11);
  choppingBlock(ctx, x - 11, y + 8);
}

/** Bench of marble left by the cutting, with the grooves where the next blocks will split. */
function bench(ctx: Ctx, x: number, y: number, k: number, h: number) {
  box(ctx, x, y, k, h, '#efeae0');
  for (const u of [0.33, 0.67]) {
    leftRect(ctx, x, y, k, u - 0.012, u + 0.012, 0, h, '#bfb6a6');
    rightRect(ctx, x, y, k, u - 0.012, u + 0.012, 0, h, '#968e80');
  }
}

/** Fluted drum of a column, as they left the quarries for the temples. */
function columnDrum(ctx: Ctx, x: number, y: number) {
  const r = 4.8;
  const h = 6;
  drum(ctx, x, y, r, r, h, PAL.marble);
  for (let i = 1; i < 7; i++) {
    const a = (i / 7) * Math.PI;
    const fx = x + Math.cos(a) * r;
    const fy = y + Math.sin(a) * r * 0.5;
    line(ctx, 0.5, '#aaa294', [fx, fy, fx, fy - h]);
  }
  disc(ctx, x, y - h, 0.9, '#a39a8c');
}

/** Two-legged crane leaning over the yard, a block of marble hanging from its top. */
function crane(ctx: Ctx, x: number, y: number, sway: number) {
  const topX = x + 15;
  const topY = y - 27;
  line(ctx, 0.8, '#6b5a48', [topX, topY, x - 9, y - 1]);
  line(ctx, 2, PAL.woodDark, [x, y - 3, topX, topY]);
  line(ctx, 2, PAL.woodDark, [x + 9, y + 5, topX, topY]);
  line(ctx, 1.4, PAL.woodDark, [x + 4, y - 9.4, x + 11, y - 5.7]);
  const bx = topX + sway;
  const by = y + 1;
  line(ctx, 0.9, '#5a4a3a', [topX, topY, bx, by - 9]);
  box(ctx, bx, by, 0.15, 6.5, '#f8f6f0');
  line(ctx, 0.8, '#6b5a48', [bx - 2.4, by - 5.3, bx, by - 10, bx + 2.4, by - 5.3]);
  circle(ctx, topX, topY, 1.6, '#4f3524');
}

function drawQuarry(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // marble face cut in steps, a crane lifting a block out, a column drum ready for a temple
  diamond(ctx, x, y, 0.85, '#dcd6ca');
  diamond(ctx, x, y + 1, 0.7, '#c9c1b2');
  bench(ctx, x + 2, y - 4, 0.54, 7);
  bench(ctx, x + 6, y - 15, 0.3, 8);
  columnDrum(ctx, x + 16, y + 5);
  crane(ctx, x - 16, y + 6, o.working ? Math.sin(t * 2) * 1.5 : 0);
}

/** Facets of the mine's hill: corners as offsets from the tile's centre, and how much light each takes. */
const HILL: [number[], number][] = [
  [[-26, 0, -18, -11, -10, -20, -5, -6, -3, 11], 1],
  [[-10, -20, -1, -16, -5, -6], 0.8],
  [[-1, -16, 7, -27, 9, -8, -3, 11, -5, -6], 0.93],
  [[7, -27, 17, -15, 25, -1, 13, -2, 9, -8], 0.72],
  [[9, -8, 13, -2, 25, -1, 13, 6, -3, 11], 0.62],
];
const MALACHITE = '#4fa08a';

/** Wicker basket heaped with copper ore. */
function oreBasket(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 3.2, 4, 4.5, '#a9793f');
  for (const [dx, dy, c] of [[-1.6, -5, '#7a5a46'], [1.7, -5.2, '#8a6a55'], [0, -6.6, MALACHITE]] as [number, number, string][])
    circle(ctx, x + dx, y + dy, 1.9, c);
}

/** Way into the hill, framed by stone posts and a lintel; (x, y) is the foot of its left post. */
function adit(ctx: Ctx, x: number, y: number, lit: boolean, t: number) {
  const w = 11;
  const s = w * 0.45;
  const h = 12;
  poly(ctx, [x, y, x + w, y + s, x + w, y + s - h, x, y - h], PAL.limestone);
  poly(ctx, [x + 2, y + 0.9, x + w - 2, y + s - 0.9, x + w - 2, y + s + 1.8 - h, x + 2, y + 3.6 - h], '#2b2420');
  poly(ctx, [x - 1.5, y - h - 0.7, x + w + 1.5, y + s - h + 0.7, x + w + 1.5, y + s - h + 3.4, x - 1.5, y - h + 2], PAL.marble);
  if (lit) circle(ctx, x + w / 2, y + s / 2 - 5, 1.2 + Math.sin(t * 6) * 0.3, '#ffb347');
}

function drawMine(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // rocky hill veined with green copper ore, a stone-framed adit, and baskets of ore brought out
  groundShadow(ctx, x, y, 0.82);
  for (const [pts, light] of HILL) poly(ctx, pts.map((v, i) => v + (i % 2 ? y : x)), shade('#bfa98a', light));
  line(ctx, 1.3, MALACHITE, [x + 1, y - 13, x + 4, y - 9, x + 3, y - 5, x + 6, y - 2]);
  line(ctx, 1.1, shade(MALACHITE, 0.8), [x + 12, y - 16, x + 14, y - 11, x + 18, y - 8]);
  adit(ctx, x - 19, y + 3, o.working, t);
  oreBasket(ctx, x + 16, y + 7);
  oreBasket(ctx, x + 7, y + 11.5);
}

export const GATHERING_ART: Partial<Record<BuildingId, BuildingArt>> = {
  woodcutter: drawWoodcutter,
  quarry: drawQuarry,
  mine: drawMine,
};
