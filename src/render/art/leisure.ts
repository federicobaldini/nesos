// Art for the places where the town enjoys itself: theatre and baths.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, shade, poly, box, block, circle, disc, dome, drum, groundShadow, line, smoke, type Ctx } from './primitives';
import { amphora, column } from './props';

/** Tiers of the theatre from the top row down: radius of each and its height above the orchestra, in pixels. */
const TIERS: [number, number][] = [
  [28, 15],
  [24, 11.5],
  [20, 8],
  [16, 4.5],
];
const ORCHESTRA = 12.5;
/** Spectators on a full day: tier, and place along it (0 left end, 1 right end). */
const CROWD: [number, number][] = [
  [0, 0.22], [0, 0.4], [0, 0.46], [0, 0.71], [0, 0.85],
  [1, 0.15], [1, 0.33], [1, 0.52], [1, 0.6], [1, 0.8],
  [2, 0.25], [2, 0.38], [2, 0.62], [2, 0.88],
  [3, 0.3], [3, 0.55], [3, 0.75],
];
const CROWD_TUNICS = [PAL.terracotta, PAL.aegean, PAL.ochre, PAL.plaster, PAL.olive];

/** Back half of a circle of radius r lying flat at height h, closed along its diameter. */
function halfDisc(ctx: Ctx, x: number, y: number, r: number, h: number, fill: string) {
  ctx.beginPath();
  ctx.ellipse(x, y - h, r, r * 0.5, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** End wall of the seats, stepping down toward the orchestra on one side (-1 left, 1 right). */
function endWall(ctx: Ctx, x: number, y: number, side: 1 | -1) {
  const pts: number[] = [x + side * TIERS[0][0], y];
  TIERS.forEach(([r, h], i) => {
    const inner = TIERS[i + 1]?.[0] ?? ORCHESTRA;
    pts.push(x + side * r, y - h, x + side * inner, y - h);
  });
  pts.push(x + side * ORCHESTRA, y);
  poly(ctx, pts, shade(PAL.limestone, side < 0 ? 0.9 : 0.78));
}

function drawTheater(ctx: Ctx, x: number, y0: number, _t: number, o: BuildingArtOpts) {
  // marble seats in a half circle around the orchestra, with the altar of Dionysus in the middle and a pillar at each way in
  const y = y0 + 1;
  groundShadow(ctx, x, y, 0.95);
  drum(ctx, x, y + 1, 29, 29, 1, PAL.limestone);
  disc(ctx, x, y, ORCHESTRA + 1.5, PAL.marble);
  disc(ctx, x, y, ORCHESTRA, '#dcc79c');
  TIERS.forEach(([r, h], i) => {
    // the riser behind each row shows between its edge at the height above and its own
    if (i) halfDisc(ctx, x, y, r, TIERS[i - 1][1], shade(PAL.marbleShade, 0.82));
    halfDisc(ctx, x, y, r, h, i ? PAL.marble : PAL.marbleShade);
  });
  halfDisc(ctx, x, y, ORCHESTRA, TIERS[3][1], shade(PAL.marbleShade, 0.82));
  halfDisc(ctx, x, y, ORCHESTRA, 0, '#dcc79c');
  if (o.working) crowd(ctx, x, y);
  endWall(ctx, x, y, -1);
  endWall(ctx, x, y, 1);
  for (const side of [-1, 1]) column(ctx, x + side * 17, y + 5, 12, 1.4);
  drum(ctx, x, y + 1, 2.6, 2.2, 4, PAL.marble);
  circle(ctx, x, y - 3.6, 1, PAL.terracotta);
}

function crowd(ctx: Ctx, x: number, y: number) {
  CROWD.forEach(([tier, u], i) => {
    const [r, h] = TIERS[tier];
    const row = (r + (TIERS[tier + 1]?.[0] ?? ORCHESTRA)) / 2;
    const a = Math.PI * (1 + u);
    const px = x + Math.cos(a) * row;
    const py = y - h + Math.sin(a) * row * 0.5;
    poly(ctx, [px - 1.7, py + 0.8, px + 1.7, py + 0.8, px + 1.1, py - 3, px - 1.1, py - 3], CROWD_TUNICS[i % CROWD_TUNICS.length]);
    circle(ctx, px, py - 4, 1.3, i % 3 ? '#d6a57a' : '#b98458');
  });
}

function drawBaths(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // along the back of a paved court a round bath house under a dome, with the furnace at its side; in front, an open pool
  groundShadow(ctx, x, y, 0.9);
  box(ctx, x, y + 1, 0.9, 1.5, PAL.limestone);
  const [hx, hy] = onCourt(x, y, -3, 5.6);
  const r = 12;
  drum(ctx, hx, hy, r, r, 12, PAL.plaster);
  bathDoor(ctx, hx, hy, r);
  drum(ctx, hx, hy - 12, r + 0.8, r + 0.8, 1.8, PAL.aegean);
  dome(ctx, hx, hy - 13.8, r, PAL.terracotta);
  disc(ctx, hx, hy - 25.6, 2.4, '#4a3d33');
  const [fx, fy] = onCourt(x, y, 10, 6);
  block(ctx, fx, fy, 3.2, 4, 7, PAL.terracotta);
  drum(ctx, fx, fy - 7, 2.2, 1.8, 10, PAL.terracottaDark);
  pool(ctx, ...onCourt(x, y, -2, -8), t, o.working);
  amphora(ctx, ...onCourt(x, y, 11.5, -8), 0.6);
  if (!o.working) return;
  smoke(ctx, fx, fy - 17, t);
  steam(ctx, ...onCourt(x, y, -2, -8), t);
}

/** Screen position of a point of the court: `u` px toward the bottom right, `v` px toward the top right, as in `block`. */
const onCourt = (x: number, y: number, u: number, v: number): [number, number] => [x + u + v, y - 0.5 + (u - v) / 2];

/** Doorway in the round wall, facing the pool. */
function bathDoor(ctx: Ctx, x: number, y: number, r: number) {
  const foot = (dx: number) => y + Math.sqrt(r * r - dx * dx) / 2;
  const [a, b] = [-10, -5.5];
  poly(ctx, [x + a, foot(a), x + b, foot(b), x + b, foot(b) - 8, x + a, foot(a) - 8], PAL.woodDark);
}

/** Pool with a marble rim and glints of light on the water. */
function pool(ctx: Ctx, x: number, y: number, t: number, warm: boolean) {
  const [a, b, h] = [9.5, 4.5, 2.2];
  block(ctx, x, y, a, b, h, PAL.marble);
  block(ctx, x, y - h + 0.5, a - 1.4, b - 1.4, 0, warm ? '#69aec4' : '#5a96b5');
  const drift = warm ? Math.sin(t * 1.3) : 0;
  for (const [u, v] of [[-4 + drift, 1], [3 - drift, -1]]) line(ctx, 0.8, 'rgba(255,255,255,0.55)', [x + u + v - 2, y - 2 + (u - v) / 2 - 1, x + u + v + 2, y - 2 + (u - v) / 2 + 1]);
}

/** Wisps of steam rising off warm water. */
function steam(ctx: Ctx, x: number, y: number, t: number) {
  for (let i = 0; i < 4; i++) {
    const rise = (t * 0.3 + i / 4) % 1;
    ctx.globalAlpha = (1 - rise) * 0.4;
    circle(ctx, x - 7 + i * 4.5 + Math.sin(t + i * 2) * 1.5, y - 4 - rise * 14, 1.8 + rise * 3, '#ffffff');
  }
  ctx.globalAlpha = 1;
}

export const LEISURE_ART: Partial<Record<BuildingId, BuildingArt>> = { theater: drawTheater, baths: drawBaths };
