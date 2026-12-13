// Art for the household economy: fig orchard, vineyard, sheepfold, mill, winery and weaver.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, at, poly, diamond, box, block, leftRect, rightRect, panelLeft, line, dome, gable, hipRoof, openShed, wall, door, circle, groundShadow, smoke, drum, disc, type Ctx } from './primitives';
import { amphora, sack } from './props';

/** Screen point at grid offset (a, b) of a tile footprint with scale k, both in -0.5..0.5. */
function onTile(x: number, y: number, a: number, b: number, k: number): [number, number] {
  return [x + (a - b) * HW * k, y + (a + b) * HH * k];
}

function figTree(ctx: Ctx, x: number, y: number, sway: number) {
  ctx.strokeStyle = '#8a7560';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 2, y - 4, x + sway, y - 7);
  ctx.stroke();
  circle(ctx, x - 4 + sway, y - 9, 4.5, '#467f3c');
  circle(ctx, x + 4 + sway, y - 9, 4.5, '#3e7535');
  circle(ctx, x + sway, y - 12.5, 5, '#5a984a');
  for (const [dx, dy] of [
    [-4, -9],
    [2, -13],
    [4.5, -7.5],
    [-1, -7],
  ])
    circle(ctx, x + dx + sway, y + dy, 1.4, PAL.fig);
}

function drawOrchard(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  diamond(ctx, x, y, 0.9, '#a9a064');
  for (const [a, b] of [
    [-0.25, -0.25],
    [0.25, -0.25],
    [-0.25, 0.25],
    [0.25, 0.25],
  ]) {
    const [px, py] = onTile(x, y, a, b, 0.9);
    figTree(ctx, px, py + 2, o.working ? Math.sin(t * 1.2 + a * 4 + b * 7) * 0.8 : 0);
  }
  if (o.variant % 2) {
    // figs drying in the sun on a reed mat
    poly(ctx, [x + 10, y + 6, x + 18, y + 2, x + 24, y + 5, x + 16, y + 9], '#d9c48c');
    for (let i = 0; i < 4; i++) circle(ctx, x + 13 + i * 2.6, y + 5.5 - i * 0.9, 1.1, '#7a4a5a');
  }
}

/** One row of vines on stakes, running from back-left to front-right along b. */
function vineRow(ctx: Ctx, x: number, y: number, a: number, t: number, working: boolean) {
  const stakes = [-0.38, -0.13, 0.13, 0.38].map((b) => onTile(x, y, a, b, 0.9));
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [px, py] of stakes) {
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - 11);
  }
  ctx.moveTo(stakes[0][0], stakes[0][1] - 9);
  ctx.lineTo(stakes[3][0], stakes[3][1] - 9);
  ctx.stroke();
  stakes.forEach(([px, py], i) => {
    const sway = working ? Math.sin(t * 1.5 + i + a * 5) * 0.6 : 0;
    circle(ctx, px + 2 + sway, py - 9, 3.2, PAL.oliveDark);
    circle(ctx, px - 1.5 + sway, py - 10.5, 2.8, '#6f9a4a');
    circle(ctx, px + 1 + sway, py - 5.5, 1.6, '#6b3a6b');
    circle(ctx, px + 2.6 + sway, py - 6.8, 1.4, '#7b4a8a');
  });
}

function drawVineyard(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  diamond(ctx, x, y + 1, 0.92, '#8a5a34');
  diamond(ctx, x, y, 0.88, '#a77a4c');
  for (const a of [-0.3, 0, 0.3]) vineRow(ctx, x, y, a, t, o.working);
  if (o.variant % 2) {
    sack(ctx, x + 14, y + 9);
    amphora(ctx, x + 20, y + 6, 0.6);
  }
}

const WOOL = '#f4eee0';
const DARK_WOOL = '#7a6250';

/** A sheep looking left (facing -1) or right (1), lowering its head to graze while the fold works. */
function sheep(ctx: Ctx, x: number, y: number, facing: number, wool: string, graze: number) {
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 0.6, 5, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a382d';
  for (const dx of [-3, -1.2, 1.4, 3]) ctx.fillRect(x + dx - 0.45, y - 2.5, 0.9, 3);
  // fleece: the shaded underside, then the curls in the light
  ctx.beginPath();
  ctx.ellipse(x, y - 4.2, 4.8, 2.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(wool, 0.84);
  ctx.fill();
  for (const [dx, dy, r] of [[-2.8, -4.9, 2.1], [2.8, -4.9, 2.1], [0, -5.5, 2.6]]) circle(ctx, x + dx, y + dy, r, wool);
  const hx = x + facing * 5.2;
  const hy = y - 5.6 + graze * 3;
  poly(ctx, [hx - facing * 1.6, hy - 1.5, hx + facing * 0.6, hy - 1.3, hx + facing * 1.7, hy + 1.5, hx + facing * 0.4, hy + 2.1, hx - facing * 1.5, hy + 1], '#4a382d');
  circle(ctx, hx - facing * 0.9, hy - 1.3, 1.3, wool);
}

const PEN = 0.82;
/** Half the thickness of the pen's walls, in pixels. */
const PEN_WALL = 1.2;
/** How far a wall runs past a corner to close it, as a share of its length. */
const PEN_CORNER = PEN_WALL / (HW * PEN);
const PEN_STONE = '#c4b89f';
/** Where the gate opens along the front-left wall, as shares of its length. */
const GATE = [0.36, 0.62];

/** Dry-stone wall along one edge of the pen, from share u0 to u1 of its length, with the joints between the stones. */
function penWall(ctx: Ctx, x: number, y: number, edge: 'frontLeft' | 'frontRight' | 'backLeft' | 'backRight', u0: number, u1: number) {
  const height = 4.5;
  const hw = HW * PEN;
  const falling = edge === 'frontLeft' || edge === 'backRight';
  const slope = falling ? 0.5 : -0.5;
  const startX = edge === 'frontLeft' || edge === 'backLeft' ? x - hw : x;
  const startY = edge === 'backRight' ? y - HH * PEN : edge === 'frontRight' ? y + HH * PEN : y;
  const at = (u: number) => [startX + u * hw, startY + u * hw * slope];
  const half = ((u1 - u0) * hw) / 2;
  const [cx, cy] = at((u0 + u1) / 2);
  block(ctx, cx, cy, falling ? half : PEN_WALL, falling ? PEN_WALL : half, height, PEN_STONE);
  if (edge.startsWith('back')) return;
  const joint = shade(PEN_STONE, falling ? 0.76 : 0.58);
  const stones = Math.round((u1 - u0) * 6);
  for (let i = 0; i < stones; i++) {
    const [jx, jy] = at(u0 + ((i + 0.5) / stones) * (u1 - u0));
    const low = i % 2 ? 0 : height / 2;
    const foot = jy + PEN_WALL / 2 - low;
    line(ctx, 0.6, joint, [jx, foot, jx, foot - height / 2]);
  }
}

/** Wooden hurdle closing the gap in the front-left wall. */
function hurdle(ctx: Ctx, x: number, y: number) {
  const hw = HW * PEN;
  const [x0, x1] = GATE.map((u) => x - hw + u * hw);
  const ground = (px: number) => y + (px - x + hw) / 2;
  for (const up of [2, 4.6]) line(ctx, 1, PAL.wood, [x0, ground(x0) - up, x1, ground(x1) - up]);
  for (const px of [x0, x1]) line(ctx, 1.6, PAL.woodDark, [px, ground(px) + 0.6, px, ground(px) - 7]);
}

/** Stone cote under a thatched roof, open on the yard, where the flock spends the night. */
function cote(ctx: Ctx, x: number, y: number) {
  const k = 0.36;
  box(ctx, x, y, k, 9, PAL.limestone);
  leftRect(ctx, x, y, k, 0.2, 0.8, 0, 7, '#3b2c22');
  gable(ctx, x, y - 9, k + 0.05, 8, PAL.thatch, PAL.limestone);
}

/** The flock, back to front: place on the tile, side each looks to, wool. */
const FLOCK: [number, number, number, string][] = [
  [0.26, -0.22, 1, WOOL],
  [-0.22, 0.28, -1, WOOL],
  [0.14, 0.06, -1, WOOL],
  [0.3, 0.2, 1, DARK_WOOL],
  [0.04, 0.32, 1, WOOL],
];

function drawFold(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // pen of dry-stone walls with a hurdle for a gate, a thatched cote at the back, the flock grazing
  groundShadow(ctx, x, y, 0.88);
  diamond(ctx, x, y, PEN, '#a9b871');
  penWall(ctx, x, y, 'backLeft', 0, 1);
  penWall(ctx, x, y, 'backRight', 0, 1 - PEN_CORNER);
  cote(ctx, x, y - 6);
  FLOCK.slice(0, 4 + (o.variant % 2)).forEach(([a, b, facing, wool], i) => {
    const [px, py] = onTile(x, y, a, b, PEN);
    sheep(ctx, px, py, facing, wool, o.working ? Math.max(0, Math.sin(t * 1.1 + i * 1.7)) : 0);
  });
  penWall(ctx, x, y, 'frontLeft', -PEN_CORNER, GATE[0]);
  hurdle(ctx, x, y);
  penWall(ctx, x, y, 'frontLeft', GATE[1], 1 + PEN_CORNER);
  penWall(ctx, x, y, 'frontRight', PEN_CORNER, 1 + PEN_CORNER);
}

function donkey(ctx: Ctx, x: number, y: number, facing: number) {
  ctx.fillStyle = '#5f5650';
  for (const dx of [-3, 2.5]) ctx.fillRect(x + dx, y - 3, 1.2, 3);
  ctx.beginPath();
  ctx.ellipse(x, y - 5, 5, 2.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#8c8078';
  ctx.fill();
  circle(ctx, x + facing * 5.5, y - 7, 2, '#8c8078');
  poly(ctx, [x + facing * 5, y - 9, x + facing * 5.5, y - 12, x + facing * 6.5, y - 9], '#5f5650');
}

/** Hourglass millstone on a round base, as in the bakeries of the time. */
function hourglassMill(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 6, 6, 3, '#a39a8c');
  drum(ctx, x, y - 3, 4.8, 2.8, 5, '#b9b2a5');
  drum(ctx, x, y - 8, 2.8, 5, 5.5, '#c6bfb2');
  // the hopper, full of grain
  disc(ctx, x, y - 13.5, 3.7, '#8a8276');
  disc(ctx, x, y - 13.2, 3, PAL.barley);
}

/** Hourglass millstone turned by a donkey walking round it; the donkey goes behind the stone half of the time. */
function donkeyMill(ctx: Ctx, x: number, y: number, t: number, working: boolean) {
  const angle = working ? t * 0.9 : 0.6;
  const dx = Math.cos(angle) * 11;
  const dy = Math.sin(angle) * 5.5;
  const behind = dy < 0;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d6c7a6';
  ctx.fill();
  const facing = Math.sin(angle) > 0 ? -1 : 1;
  if (behind) donkey(ctx, x + dx, y + dy, facing);
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - dx * 0.55, y - 7 - dy * 0.55);
  ctx.lineTo(x + dx * 0.8, y - 5 + dy * 0.8);
  ctx.stroke();
  hourglassMill(ctx, x, y);
  if (!behind) donkey(ctx, x + dx, y + dy, facing);
}

function drawMill(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // bakery house with a domed bread oven, and the donkey mill in the yard
  groundShadow(ctx, x, y, 0.75);
  wall(ctx, x + 8, y - 6, 0.38, 13, PAL.plasterWarm);
  door(ctx, x + 8, y - 6, 0.38, 0.55);
  hipRoof(ctx, x + 8, y - 19, 0.38, 6);
  dome(ctx, x + 18, y + 4, 6, '#c9a27a');
  ctx.beginPath();
  ctx.ellipse(x + 15, y + 5, 2.2, 2.6, 0, Math.PI, 0);
  ctx.fillStyle = o.working ? '#ff9a3a' : '#4a302a';
  ctx.fill();
  if (o.working) smoke(ctx, x + 19, y - 4, t);
  donkeyMill(ctx, x - 10, y + 2, t, o.working);
}

function drawWinery(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // press house, a treading vat of purple must under an awning, and jars of wine
  groundShadow(ctx, x, y, 0.75);
  wall(ctx, x + 6, y - 7, 0.42, 14, PAL.plaster);
  door(ctx, x + 6, y - 7, 0.42, 0.4);
  gable(ctx, x + 6, y - 21, 0.42, 8, PAL.terracotta, PAL.plaster);
  box(ctx, x - 10, y + 3, 0.28, 5, PAL.limestone);
  diamond(ctx, x - 10, y - 2, 0.22, '#6b2a45');
  openShed(ctx, x - 10, y + 3, 0.3, 16, 3, PAL.thatch);
  for (let i = 0; i < 3; i++) amphora(ctx, x + 8 + i * 4.5, y + 10 - i * 2.2, 0.7);
  circle(ctx, x - 18, y + 9, 2.2, '#6b3a6b');
  circle(ctx, x - 15.5, y + 10, 2, '#7b4a8a');
}

/** Dyed wool, for the cloth on the loom and the rolls beside it. */
const DYES = ['#b5473a', '#2f6fa8', '#e3c25a'];

/** Upright loom standing along the front-left side: posts and beam, the cloth growing down from it, clay weights on the warp. */
function loom(ctx: Ctx, x: number, y: number, dye: string) {
  const half = 7;
  const top = 21;
  for (const u of [-half, half]) line(ctx, 1.7, PAL.woodDark, [...at(x, y, u, 2), ...at(x, y - top, u, 0)]);
  panelLeft(ctx, x, y, -half + 1.2, half - 1.2, 0, 4.5, top - 1, '#e9dcc0');
  panelLeft(ctx, x, y, -half + 1.2, half - 1.2, 0, 9.5, top - 1, dye);
  panelLeft(ctx, x, y, -half + 1.2, half - 1.2, 0, 16, 17.6, '#f3ead8');
  // a meander, reduced to its teeth
  for (let u = -5; u < 5; u += 2.2) panelLeft(ctx, x, y, u, u + 1.1, 0, 11.4, 13.6, '#f3ead8');
  for (const u of [-3.4, -1.1, 1.2, 3.5]) line(ctx, 0.5, '#b9a98a', [...at(x, y - 4.5, u, 0), ...at(x, y - 9.5, u, 0)]);
  line(ctx, 2.2, PAL.wood, [...at(x, y - top, -half - 1.5, 0), ...at(x, y - top, half + 1.5, 0)]);
  line(ctx, 1.2, PAL.wood, [...at(x, y - 9, -half, 0), ...at(x, y - 9, half, 0)]);
  for (let i = 0; i < 5; i++) circle(ctx, ...at(x, y - 3.6, -4.8 + i * 2.4, 0), 1.1, PAL.terracottaDark);
}

/** Roll of cloth lying along the bottom-right axis, its end in sight. */
function clothRoll(ctx: Ctx, x: number, y: number, color: string) {
  const r = 2.3;
  const [bx, by] = at(x, y - r, -5, 0);
  const [ex, ey] = at(x, y - r, 5, 0);
  circle(ctx, bx, by, r, shade(color, 0.86));
  line(ctx, r * 2, shade(color, 0.86), [bx, by, ex, ey]);
  line(ctx, r * 0.9, shade(color, 1.1), [bx, by - r * 0.5, ex, ey - r * 0.5]);
  circle(ctx, ex, ey, r, shade(color, 0.7));
  circle(ctx, ex, ey, r * 0.5, shade(color, 1.1));
}

/** Basket of wool ready to be spun. */
function woolBasket(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 2.8, 3.6, 4, '#a9793f');
  for (const [dx, dy] of [[-1.5, -4.6], [1.6, -4.7], [0, -5.9]]) circle(ctx, x + dx, y + dy, 1.8, WOOL);
}

function drawWeaver(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // weaver's house with the loom set up in the courtyard, wool to spin and rolls of finished cloth
  groundShadow(ctx, x, y, 0.8);
  diamond(ctx, x, y, 0.82, '#dcc79c');
  wall(ctx, x + 6, y - 6, 0.42, 14, PAL.plasterWarm);
  door(ctx, x + 6, y - 6, 0.42, 0.72);
  rightRect(ctx, x + 6, y - 6, 0.42, 0.4, 0.58, 7, 11, '#3b3430');
  hipRoof(ctx, x + 6, y - 20, 0.42, 6);
  const look = o.variant % 2;
  loom(ctx, ...at(x, y, -5, -8), DYES[look]);
  const [rx, ry] = at(x, y, 7, -1.5);
  clothRoll(ctx, rx + 4.4, ry - 2.2, DYES[2]);
  clothRoll(ctx, rx, ry, DYES[1 - look]);
  clothRoll(ctx, rx + 2.2, ry - 4.6, '#f1e2c6');
  woolBasket(ctx, ...at(x, y, 7.5, -10.5));
}

export const HOUSEHOLD_ART: Partial<Record<BuildingId, BuildingArt>> = {
  orchard: drawOrchard,
  vineyard: drawVineyard,
  fold: drawFold,
  mill: drawMill,
  winery: drawWinery,
  weaver: drawWeaver,
};
