// Art for the town's public works: storehouse, harbor and barracks.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, dome, gable, leftRect, rightRect, wall, door, circle, line, drum, groundShadow, flag, type Ctx } from './primitives';
import { amphora, column, portico, sack, ship } from './props';

const BRONZE = '#c98b3c';
const BRONZE_DARK = '#8f5f28';
const CRIMSON = '#9e2f2a';

/** Beehive granary of white plaster with a painted band and a hatch, like the clay models found in Athens. */
function granary(ctx: Ctx, x: number, y: number, r: number) {
  drum(ctx, x, y, r, r * 0.96, 5, PAL.plaster);
  drum(ctx, x, y - 5, r * 0.97, r * 0.95, 1.6, PAL.terracotta);
  dome(ctx, x, y - 6.6, r * 0.93, PAL.plaster);
  drum(ctx, x, y - 6 - r * 0.9, 1.7, 1.3, 1.6, PAL.terracotta);
  poly(ctx, [x - r * 0.62, y - 8, x - r * 0.12, y - 7.6, x - r * 0.12, y - 10.8, x - r * 0.62, y - 11.2], PAL.woodDark);
}

function drawStorehouse(ctx: Ctx, x: number, y: number) {
  // long store with a wide door and air slits under the roof, beehive granaries beside it, goods waiting outside
  groundShadow(ctx, x, y, 0.8);
  const bx = x - 5;
  const by = y - 6;
  const k = 0.5;
  wall(ctx, bx, by, k, 14, PAL.plasterWarm);
  leftRect(ctx, bx, by, k, 0.28, 0.72, 0, 11, shade(PAL.limestone, 0.95));
  leftRect(ctx, bx, by, k, 0.33, 0.67, 0, 9.5, PAL.woodDark);
  leftRect(ctx, bx, by, k, 0.49, 0.51, 0, 9.5, PAL.wood);
  for (const u of [0.2, 0.4, 0.6, 0.8]) rightRect(ctx, bx, by, k, u - 0.03, u + 0.03, 8, 12, '#4a3d33');
  gable(ctx, bx, by - 14, k + 0.06, 10, PAL.terracotta, PAL.plasterWarm);
  granary(ctx, x + 19, y - 1, 6.5);
  granary(ctx, x + 9, y + 6, 6.5);
  sack(ctx, x - 20, y + 5);
  sack(ctx, x - 15, y + 7.5);
  for (let i = 0; i < 3; i++) amphora(ctx, x - 8 + i * 4.5, y + 10 + i * 2, 0.65);
}

/** Bronze dolphin leaping on top of a marble column: the harbor's landmark. */
function dolphinColumn(ctx: Ctx, x: number, y: number) {
  box(ctx, x, y, 0.1, 2.5, PAL.limestone);
  column(ctx, x, y - 2, 19, 1.6);
  const top = y - 22.5;
  ctx.beginPath();
  ctx.moveTo(x - 6, top - 1);
  ctx.quadraticCurveTo(x - 1, top - 9, x + 6, top - 1.5);
  ctx.quadraticCurveTo(x + 0.5, top - 3.5, x - 2.2, top);
  ctx.closePath();
  ctx.fillStyle = BRONZE;
  ctx.fill();
  poly(ctx, [x - 4.5, top - 1.5, x - 8, top - 1, x - 6, top + 2.5], BRONZE_DARK);
  poly(ctx, [x - 0.6, top - 5, x + 0.2, top - 8, x + 2.4, top - 4.6], BRONZE_DARK);
}

/** Paving lines along the quay, `top` px above the ground. */
function paving(ctx: Ctx, x: number, y: number, k: number) {
  for (let i = 1; i < 5; i++) {
    const u = i / 5;
    const sx = x - HW * k * (1 - u);
    const sy = y + HH * k * u;
    line(ctx, 0.8, 'rgba(120,100,70,0.3)', [sx, sy, sx + HW * k, sy - HH * k]);
  }
}

function drawHarbor(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // stone quay with the merchants' stoa, the dolphin column, cargo and mooring posts
  if (o.water) ship(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, true);
  const k = 0.88;
  box(ctx, x, y + 2, k, 4, '#ddd3bf');
  paving(ctx, x, y - 2, k);
  portico(ctx, x + 3, y - 6, 0.36, 12, PAL.marble);
  dolphinColumn(ctx, x - 18, y - 1);
  box(ctx, x + 18, y, 0.11, 4, PAL.wood);
  sack(ctx, x + 12, y + 4.5);
  for (const [dx, dy] of [[-8, 3], [-3.5, 5.2], [1, 7.4]]) amphora(ctx, x + dx, y + dy, 0.7);
  for (const [dx, dy] of [[-12.5, 5.5], [12.5, 5.5]]) drum(ctx, x + dx, y + dy, 1.5, 1.9, 3.2, '#5a4a3c');
}

/** Round shield hung on a wall; `slope` is how the wall runs on screen (0.5 on the left face, -0.5 on the right). */
function wallShield(ctx: Ctx, x: number, y: number, slope: number, r: number, field: string) {
  ctx.save();
  ctx.transform(0.9, 0.9 * slope, 0, 1, x, y);
  circle(ctx, 0, 0, r, BRONZE);
  circle(ctx, 0, 0, r * 0.76, field);
  circle(ctx, 0, 0, r * 0.3, '#f0d9a8');
  ctx.restore();
}

/** Trophy of arms: a fallen enemy's helmet, breastplate and shield hung on a post. */
function trophy(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 3.6, 3, 2.5, PAL.limestone);
  line(ctx, 1.6, PAL.woodDark, [x, y - 2, x, y - 19]);
  line(ctx, 1.4, PAL.woodDark, [x - 5, y - 13.5, x + 5, y - 13.5]);
  poly(ctx, [x - 3.2, y - 14.5, x + 3.2, y - 14.5, x + 2.4, y - 7.5, x - 2.4, y - 7.5], BRONZE);
  poly(ctx, [x + 0.4, y - 14.5, x + 3.2, y - 14.5, x + 2.4, y - 7.5, x + 0.4, y - 7.5], BRONZE_DARK);
  circle(ctx, x, y - 18, 2.4, BRONZE);
  ctx.fillStyle = PAL.blackFigure;
  ctx.fillRect(x - 1.5, y - 18, 3, 1);
  // crest
  ctx.beginPath();
  ctx.arc(x, y - 18.4, 3.6, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = CRIMSON;
  ctx.lineWidth = 1.7;
  ctx.stroke();
  circle(ctx, x - 4.8, y - 11, 3, BRONZE_DARK);
  circle(ctx, x - 4.8, y - 11, 2.2, CRIMSON);
}

/** Spears leaning on a rail. */
function spearRack(ctx: Ctx, x: number, y: number) {
  for (let i = 0; i < 4; i++) {
    const sx = x + i * 3;
    const sy = y - i * 1.5;
    line(ctx, 0.9, PAL.wood, [sx, sy, sx + 1.5, sy - 15]);
    poly(ctx, [sx + 0.6, sy - 15, sx + 2.4, sy - 15, sx + 1.8, sy - 18.5], '#d9dde0');
  }
  line(ctx, 1.4, PAL.woodDark, [x - 2, y - 7, x + 12, y - 14]);
}

function drawBarracks(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // barrack block hung with shields, a spear rack and a trophy, and a beaten-earth yard where the hoplites on duty drill (drawn as crew)
  groundShadow(ctx, x, y, 0.88);
  diamond(ctx, x, y + 1, 0.88, '#b9ab92');
  diamond(ctx, x, y + 1, 0.8, '#cdb48a');
  const bx = x + 6;
  const by = y - 7;
  const k = 0.52;
  wall(ctx, bx, by, k, 15, PAL.plasterWarm);
  leftRect(ctx, bx, by, k, 0, 1, 3, 4.6, CRIMSON);
  rightRect(ctx, bx, by, k, 0, 1, 3, 4.6, shade(CRIMSON, 0.75));
  door(ctx, bx, by, k, 0.5, 9);
  for (const u of [0.2, 0.8]) wallShield(ctx, bx - HW * k * (1 - u), by + HH * k * u - 9.5, 0.5, 3.2, u < 0.5 ? PAL.aegean : CRIMSON);
  gable(ctx, bx, by - 15, k + 0.06, 9, PAL.terracotta, PAL.marble);
  wallShield(ctx, bx + HW * k * 0.5, by + HH * k * 0.5 - 17, -0.5, 2.8, PAL.aegean);
  spearRack(ctx, bx + 4, by + 9);
  trophy(ctx, x - 20, y + 1);
  flag(ctx, x + 25, y + 1, 30, CRIMSON, o.working ? t : 0);
}

export const PUBLIC_ART: Partial<Record<BuildingId, BuildingArt>> = {
  storehouse: drawStorehouse,
  harbor: drawHarbor,
  barracks: drawBarracks,
};
