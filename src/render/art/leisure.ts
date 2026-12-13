// Art for the places where the town enjoys itself: theatre and baths.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, shade, poly, box, block, circle, disc, dome, drum, groundShadow, smoke, type Ctx } from './primitives';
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
  // round bath house under a dome with an oculus, the furnace against it, and an open pool on the paved court in front
  groundShadow(ctx, x, y, 0.9);
  box(ctx, x, y + 1, 0.9, 1.5, PAL.limestone);
  const hx = x + 7;
  const hy = y - 5;
  block(ctx, x + 20, y + 1, 4, 4, 8, PAL.terracotta);
  drum(ctx, x + 20, y - 7, 2.2, 1.8, 9, PAL.terracottaDark);
  drum(ctx, hx, hy, 14, 13.6, 12, PAL.plaster);
  drum(ctx, hx, hy - 12, 14.6, 14.6, 1.8, PAL.aegean);
  dome(ctx, hx, hy - 13.8, 13.6, PAL.terracotta);
  disc(ctx, hx, hy - 27.4, 3, '#4a3d33');
  poly(ctx, [hx - 9.5, hy + 4, hx - 4.5, hy + 6, hx - 4.5, hy - 4, hx - 9.5, hy - 6], PAL.woodDark);
  pool(ctx, x - 10, y + 4.5, t, o.working);
  for (const [dx, dy] of [[-22, 2], [-3, 12]]) column(ctx, x + dx, y + dy, 9, 1.3);
  amphora(ctx, x + 8, y + 10, 0.6);
  if (!o.working) return;
  smoke(ctx, x + 20, y - 16, t);
  steam(ctx, x - 10, y + 2, t);
}

/** Sunken pool with a marble rim and steps of light on the water. */
function pool(ctx: Ctx, x: number, y: number, t: number, warm: boolean) {
  block(ctx, x, y, 8.5, 6, 2.5, PAL.marble);
  poly(ctx, [x - 12, y - 3.6, x - 4.6, y + 0.2, x + 12, y - 2.6 + 0.2, x + 4.4, y - 6.2], warm ? '#6fb9cf' : '#5f9fc0');
  const drift = warm ? Math.sin(t * 1.3) * 1.5 : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(x - 5 + drift, y - 3.2, 5, 0.8);
  ctx.fillRect(x + 1 - drift, y - 1.9, 4, 0.8);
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
