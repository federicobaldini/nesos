// Art for the buildings that work the wild land: woodcutter, quarry and mine.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, block, gable, leftRect, rightRect, circle, groundShadow, wall, door, line, drum, disc, type Ctx } from './primitives';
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

const ROCK = '#c9b191';
const MALACHITE = '#4fa08a';

/** How high the ore seam runs at each corner of a rock's front, bottom and top edge, as shares of the rock's height. */
const SEAM = [[0.6, 0.7], [0.5, 0.66], [0.6, 0.71], [0.46, 0.6]];

/** Flat-topped rock standing on (x, y): an isometric block narrowing towards the top, its front corner broken off, a seam of copper ore across it. */
function crag(ctx: Ctx, x: number, y: number, k: number, h: number) {
  const ring = (r: number, up: number) => [
    [x - HW * r, y - up],
    [x - HW * r * 0.3, y + HH * r * 0.7 - up],
    [x + HW * r * 0.22, y + HH * r * 0.78 - up],
    [x + HW * r, y - up],
    [x + HW * r * 0.1, y - HH * r - up],
  ];
  const foot = ring(k, 0);
  const top = ring(k * 0.74, h);
  const at = (i: number, v: number) => [foot[i][0] + (top[i][0] - foot[i][0]) * v, foot[i][1] + (top[i][1] - foot[i][1]) * v];
  [0.94, 0.82, 0.68].forEach((light, i) => {
    poly(ctx, [...foot[i], ...foot[i + 1], ...top[i + 1], ...top[i]], shade(ROCK, light));
    poly(ctx, [...at(i, SEAM[i][0]), ...at(i + 1, SEAM[i + 1][0]), ...at(i + 1, SEAM[i + 1][1]), ...at(i, SEAM[i][1])], shade(MALACHITE, light + 0.08));
  });
  poly(ctx, top.flat(), shade(ROCK, 1.1));
}

/** Low scrub of the dry hills. */
function scrub(ctx: Ctx, x: number, y: number) {
  circle(ctx, x - 2.4, y - 1.6, 2.2, PAL.oliveDark);
  circle(ctx, x + 2.2, y - 1.4, 2, shade(PAL.oliveDark, 0.88));
  circle(ctx, x, y - 2.8, 2.5, PAL.olive);
}

/** Wicker basket heaped with copper ore. */
function oreBasket(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 2.8, 3.6, 4, '#a9793f');
  for (const [dx, dy, c] of [[-1.5, -4.6, '#7a5a46'], [1.6, -4.7, shade(MALACHITE, 0.8)], [0, -5.9, MALACHITE]] as [number, number, string][])
    circle(ctx, x + dx, y + dy, 1.7, c);
}

/** Way into the rock: a porch of dressed stone under a marble lintel, a lamp burning inside while the men dig. */
function adit(ctx: Ctx, x: number, y: number, lit: boolean, t: number) {
  const depth = 2;
  // (x, y) is the middle of the porch; its front face lies `depth` px towards the bottom left
  const fx = x - depth;
  const fy = y + depth / 2;
  block(ctx, x, y, 6, depth, 11, PAL.limestone);
  poly(ctx, [fx - 3.8, fy - 1.9, fx + 3.8, fy + 1.9, fx + 3.8, fy - 7.6, fx - 3.8, fy - 11.4], '#2b2420');
  block(ctx, x, y - 11, 7, depth + 0.8, 2.4, PAL.marble);
  if (lit) circle(ctx, fx, fy - 5, 1.1 + Math.sin(t * 6) * 0.3, '#ffb347');
}

/** Windlass over a stone-rimmed shaft, winding a basket of ore up and down. */
function windlass(ctx: Ctx, x: number, y: number, t: number, working: boolean) {
  const lift = working ? (1 - Math.cos(t * 1.2)) * 2.5 : 1;
  drum(ctx, x, y, 7, 7, 2, PAL.limestone);
  disc(ctx, x, y - 2, 5.2, '#2b2420');
  line(ctx, 1.6, PAL.woodDark, [x - 7, y - 3, x - 7, y - 17]);
  line(ctx, 0.8, '#6b5a48', [x, y - 13, x, y - 6 - lift]);
  drum(ctx, x, y - 2.5 - lift, 1.9, 2.4, 3, '#a9793f');
  disc(ctx, x, y - 5.5 - lift, 1.8, MALACHITE);
  // the roller between the posts, the rope wound round its middle
  line(ctx, 2.6, PAL.wood, [x - 8.5, y - 16.2, x + 8.5, y - 10.2]);
  line(ctx, 3.4, '#d9c48c', [x - 1.8, y - 13.8, x + 1.8, y - 12.6]);
  line(ctx, 1.6, PAL.woodDark, [x + 7, y + 2.5, x + 7, y - 12]);
}

function drawMine(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // outcrop of rock seamed with green copper ore, a stone porch into it, a shaft with its windlass
  groundShadow(ctx, x, y, 0.82);
  crag(ctx, x + 4, y - 4, 0.6, 22);
  crag(ctx, x - 10, y - 1, 0.5, 14);
  scrub(ctx, x - 13, y - 15);
  scrub(ctx, x + 8, y - 27);
  adit(ctx, x - 15, y + 5, o.working, t);
  windlass(ctx, x + 13, y + 5, t, o.working);
  oreBasket(ctx, x + 1, y + 11);
}

export const GATHERING_ART: Partial<Record<BuildingId, BuildingArt>> = {
  woodcutter: drawWoodcutter,
  quarry: drawQuarry,
  mine: drawMine,
};
