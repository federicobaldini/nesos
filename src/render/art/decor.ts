// Art for the ornaments: cypress garden, roadside shrine, fountain and bronze statue.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, shade, poly, diamond, box, leftRect, circle, groundShadow, line, drum, type Ctx } from './primitives';
import { amphora, column } from './props';

const BRONZE = '#b07f3e';
const BRONZE_LIGHT = '#d0a05a';
const BRONZE_DARK = '#7d5726';

/** Tall flame-shaped cypress, lit from the left; `s` scales its height more than its girth. */
function cypress(ctx: Ctx, x: number, y: number, s: number) {
  const h = 34 * s;
  const w = 4.6 * Math.sqrt(s);
  ctx.fillStyle = 'rgba(40,60,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x + 2.5, y + 0.5, w * 1.3, w * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAL.woodDark;
  ctx.fillRect(x - 1, y - 4, 2, 4);
  foliage(ctx, x, y - 2.5, w, w, h, PAL.cypress);
  foliage(ctx, x, y - 3.5, w * 0.85, w * 0.1, h * 0.96, shade(PAL.cypress, 1.22));
}

/** Flame reaching `left` and `right` px to the sides of x, its tip `h` px up. */
function foliage(ctx: Ctx, x: number, y: number, left: number, right: number, h: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - left * 1.5, y - h * 0.08, x - left * 1.1, y - h * 0.55, x, y - h);
  ctx.bezierCurveTo(x + right * 1.1, y - h * 0.55, x + right * 1.5, y - h * 0.08, x, y);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Arrangements of the trees, one per look: offset from the tile's centre and size, back to front. */
const CYPRESS_GROVES: [number, number, number][][] = [
  [[1, -8, 1.15], [-12, -2, 0.95], [13, -1, 0.85], [0, 4, 1], [-3, 10, 0.6]],
  [[-4, -8, 0.9], [9, -4, 1.2], [-14, 0, 1.05], [-1, 4, 0.75], [11, 6, 0.8]],
  [[0, -9, 1], [-9, -4, 1.2], [10, -3, 0.8], [-6, 6, 0.8], [8, 6, 1]],
  [[6, -7, 1.05], [-8, -5, 0.8], [17, 0, 0.75], [-13, 3, 1], [3, 5, 1.2]],
];

function drawCypresses(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  diamond(ctx, x, y, 0.86, '#8fb060');
  for (const [dx, dy, s] of CYPRESS_GROVES[o.variant % CYPRESS_GROVES.length]) cypress(ctx, x + dx, y + dy, s);
}

/** Bearded head of Hermes crowned with leaves, looking front-left; (x, y) is the foot of the neck. */
function hermesHead(ctx: Ctx, x: number, y: number) {
  const hair = '#cdbfa6';
  ctx.fillStyle = PAL.marbleShade;
  ctx.fillRect(x - 2, y - 3, 4, 3.5);
  circle(ctx, x + 0.9, y - 6.5, 4, hair);
  ctx.beginPath();
  ctx.ellipse(x - 0.8, y - 5.8, 3, 3.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAL.marble;
  ctx.fill();
  // pointed beard, brow, nose and eyes
  poly(ctx, [x - 3.8, y - 5, x - 1.4, y - 4.2, x + 2, y - 5.2, x + 1.4, y - 1.6, x - 1.4, y + 0.8, x - 3.4, y - 1.8], hair);
  line(ctx, 0.7, '#8f8371', [x - 2.6, y - 3.2, x - 0.2, y - 3]);
  line(ctx, 0.8, '#b9ad99', [x - 1.8, y - 7.2, x - 2, y - 5.2]);
  circle(ctx, x - 2.8, y - 6.8, 0.5, '#5f564a');
  circle(ctx, x - 0.5, y - 6.6, 0.5, '#5f564a');
  for (let i = 0; i < 6; i++) circle(ctx, x - 3.2 + i * 1.5, y - 9 - Math.sin((i / 5) * Math.PI) * 1.2, 1.1, i % 2 ? '#5a984a' : '#79b060');
}

function drawShrine(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // a herm: square marble pillar under the head of Hermes, his staff in bronze on the shaft, offerings at its foot
  groundShadow(ctx, x, y, 0.5);
  box(ctx, x, y, 0.36, 2.5, PAL.limestone);
  box(ctx, x, y - 2.5, 0.25, 2.5, PAL.marbleShade);
  box(ctx, x, y - 5, 0.15, 17, PAL.marble);
  box(ctx, x, y - 22, 0.19, 2, PAL.marble);
  hermesHead(ctx, x, y - 24);
  line(ctx, 0.8, BRONZE, [x - 2.6, y - 8, x - 2.6, y - 16]);
  ctx.beginPath();
  ctx.arc(x - 2.6, y - 14, 1.1, 0, Math.PI * 2);
  ctx.moveTo(x - 1.5, y - 17);
  ctx.arc(x - 2.6, y - 17, 1.1, 0, Math.PI);
  ctx.stroke();
  // dish of fruit and a jar of wine
  drum(ctx, x - 9, y + 5, 1.6, 3.6, 1.8, PAL.terracotta);
  for (const [dx, dy, c] of [[-1.6, 2.6, PAL.fig], [1.4, 2.6, '#c9503c'], [0, 1.6, PAL.barley]] as [number, number, string][])
    circle(ctx, x - 9 + dx, y + dy, 1.4, c);
  amphora(ctx, x + 9, y + 5, 0.6);
}

/** Stone block `a` px half long towards the bottom right and `b` px half deep towards the top right. */
function block(ctx: Ctx, x: number, y: number, a: number, b: number, h: number, color: string) {
  const left = [x - a - b, y - a / 2 + b / 2];
  const front = [x + a - b, y + a / 2 + b / 2];
  const right = [x + a + b, y + a / 2 - b / 2];
  const back = [x - a + b, y - a / 2 - b / 2];
  const up = (p: number[]) => [p[0], p[1] - h];
  poly(ctx, [...left, ...front, ...up(front), ...up(left)], shade(color, 0.94));
  poly(ctx, [...front, ...right, ...up(right), ...up(front)], shade(color, 0.74));
  poly(ctx, [...up(left), ...up(front), ...up(right), ...up(back)], shade(color, 1.06));
}

/** Pediment over a block of the same half sizes, its triangle facing front-left under a tiled roof. */
function pediment(ctx: Ctx, x: number, y: number, a: number, b: number, rise: number) {
  const lx = x - a - b;
  const ly = y - a / 2 + b / 2;
  const fx = x + a - b;
  const fy = y + a / 2 + b / 2;
  const ax = x - b;
  const ay = y + b / 2 - rise;
  poly(ctx, [lx, ly, ax, ay, ax + 2 * b, ay - b, lx + 2 * b, ly - b], shade(PAL.terracotta, 0.8));
  poly(ctx, [ax, ay, fx, fy, fx + 2 * b, fy - b, ax + 2 * b, ay - b], PAL.terracotta);
  poly(ctx, [lx, ly, fx, fy, ax, ay], PAL.marble);
  poly(ctx, [lx + 5, ly + 0.8, fx - 5, fy - 2.6, ax, ay + 2.6], PAL.aegean);
  line(ctx, 1.3, PAL.terracottaDark, [lx, ly, ax, ay, fx, fy]);
  for (const [px, py] of [[lx, ly], [ax, ay], [fx, fy]]) circle(ctx, px, py - 1, 1.3, PAL.ochre);
}

/** Bronze lion's head seen on a front-left wall. */
function lionHead(ctx: Ctx, x: number, y: number) {
  circle(ctx, x, y, 2.5, BRONZE_DARK);
  circle(ctx, x - 0.4, y + 0.2, 1.7, BRONZE);
  circle(ctx, x - 0.8, y + 1, 0.7, PAL.blackFigure);
}

function drawFountain(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // fountain house: columns under a pediment, two lion heads pouring into a marble basin
  groundShadow(ctx, x, y, 0.8);
  const a = 13;
  const bx = x - 3;
  const by = y + 2;
  const depth = 7;
  block(ctx, bx, by, a, depth, 5, PAL.marble);
  block(ctx, bx, by - 5, a - 1.6, depth - 1.6, 0, '#6fa8cf');
  const hx = bx + depth + 3;
  const hy = by - (depth + 3) / 2;
  const h = 19;
  block(ctx, hx, hy, a, 3, h, PAL.marbleShade);
  // a point of the wall's front face: u along it, v px up
  const at = (u: number, v: number): [number, number] => [hx - a - 3 + u * 2 * a, hy - a / 2 + 1.5 + u * a - v];
  for (const u of [0.06, 0.5, 0.94]) {
    const [cx, cy] = at(u, 5);
    column(ctx, cx - 1, cy + 0.5, h - 6, 1.5);
  }
  for (const [i, u] of [0.28, 0.72].entries()) {
    const [sx, sy] = at(u, 12);
    const ripple = (Math.sin(t * 3 + i * 2) + 1) / 2;
    ctx.globalAlpha = 0.55;
    diamond(ctx, sx - 5, sy + 9.5, 0.07 + ripple * 0.07, '#dceef8');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#b5dcf2';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 1.5]);
    ctx.lineDashOffset = -t * 12;
    ctx.beginPath();
    ctx.moveTo(sx - 1, sy + 1);
    ctx.quadraticCurveTo(sx - 5, sy + 1.5, sx - 5, sy + 9.5);
    ctx.stroke();
    ctx.setLineDash([]);
    lionHead(ctx, sx, sy);
  }
  block(ctx, hx, hy - h, a + 1, 4, 2.5, PAL.marble);
  pediment(ctx, hx, hy - h - 2.5, a + 1, 4, 8);
}

/** Bronze hoplite in a warrior's stance, shield on his arm and spear upright; (x, y) is between his feet. */
function bronzeHero(ctx: Ctx, x: number, y: number) {
  // cloak falling behind him
  poly(ctx, [x - 2.5, y - 18, x + 4, y - 18, x + 6.5, y - 5, x + 2, y - 6.5, x - 1, y - 5], '#6f5a35');
  // legs, the weight on the right one
  line(ctx, 2.6, BRONZE_DARK, [x + 1.4, y - 9, x + 3, y - 4.5, x + 3.4, y]);
  line(ctx, 2.8, BRONZE, [x - 1.4, y - 9, x - 2.4, y - 4.5, x - 2.4, y]);
  line(ctx, 1.4, BRONZE_DARK, [x - 4, y, x - 1.6, y + 0.4]);
  // skirt of leather strips and breastplate
  poly(ctx, [x - 3, y - 11.5, x + 2.8, y - 11.5, x + 3.6, y - 7.5, x - 3.8, y - 7.5], BRONZE_DARK);
  poly(ctx, [x - 3.8, y - 18.5, x + 3.6, y - 18.5, x + 2.7, y - 11, x - 2.8, y - 11], BRONZE);
  poly(ctx, [x + 0.8, y - 18.5, x + 3.6, y - 18.5, x + 2.7, y - 11, x + 0.8, y - 11], shade(BRONZE, 0.82));
  // spear arm
  line(ctx, 2, BRONZE, [x + 3, y - 17.5, x + 6.5, y - 15, x + 8, y - 18.5]);
  line(ctx, 1, BRONZE_DARK, [x + 8, y, x + 8, y - 29]);
  poly(ctx, [x + 6.7, y - 28.5, x + 9.3, y - 28.5, x + 8, y - 33.5], BRONZE_LIGHT);
  // crested helmet
  circle(ctx, x, y - 21.5, 2.7, BRONZE);
  poly(ctx, [x - 2.6, y - 21.5, x + 0.6, y - 21.5, x - 0.4, y - 18.4, x - 2.2, y - 18.8], BRONZE_LIGHT);
  line(ctx, 0.8, PAL.blackFigure, [x - 2.5, y - 21.3, x - 0.2, y - 21.3]);
  ctx.beginPath();
  ctx.arc(x + 0.4, y - 21.8, 3.7, Math.PI * 1.05, Math.PI * 2.15);
  ctx.strokeStyle = BRONZE_DARK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // shield, with a patina at the rim
  circle(ctx, x - 5, y - 13, 5, '#6f8f74');
  circle(ctx, x - 5, y - 13, 4.3, BRONZE);
  circle(ctx, x - 5.4, y - 13.4, 2.9, BRONZE_LIGHT);
  circle(ctx, x - 5, y - 13, 1.2, BRONZE_DARK);
}

function drawStatue(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // a bronze hoplite on a stepped marble plinth with its inscription
  groundShadow(ctx, x, y, 0.55);
  box(ctx, x, y, 0.46, 2.5, PAL.marbleShade);
  box(ctx, x, y - 2.5, 0.36, 2.5, PAL.marble);
  box(ctx, x, y - 5, 0.27, 9, PAL.marble);
  for (const v of [3.5, 5.5]) leftRect(ctx, x, y - 5, 0.27, 0.2, 0.8, v, v + 0.7, '#a39a8c');
  box(ctx, x, y - 14, 0.32, 1.8, PAL.marble);
  bronzeHero(ctx, x, y - 15.8);
}

export const DECOR_ART: Partial<Record<BuildingId, BuildingArt>> = {
  cypresses: drawCypresses,
  shrine: drawShrine,
  fountain: drawFountain,
  statue: drawStatue,
};
