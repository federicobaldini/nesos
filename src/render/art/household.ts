// Art for the household economy: fig orchard, vineyard, sheepfold, mill, winery and weaver.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, dome, gable, hipRoof, openShed, wall, door, circle, groundShadow, smoke, drum, disc, type Ctx } from './primitives';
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

function sheep(ctx: Ctx, x: number, y: number, t: number, phase: number, working: boolean) {
  const nod = working ? Math.max(0, Math.sin(t * 1.4 + phase)) * 1.5 : 0;
  ctx.fillStyle = '#5a4434';
  ctx.fillRect(x - 3, y - 2, 1, 3);
  ctx.fillRect(x + 2, y - 2, 1, 3);
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 4.6, 3.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f4eee0';
  ctx.fill();
  circle(ctx, x - 1, y - 5.5, 2, '#fbf7ee');
  const hx = phase % 2 > 1 ? x + 5 : x - 5;
  circle(ctx, hx, y - 4 + nod, 1.8, '#3a2c25');
}

/** Low dry-stone wall along the two edges that meet at the back (back = true) or at the front. */
function penWall(ctx: Ctx, x: number, y: number, k: number, back: boolean) {
  const hw = HW * k;
  const hh = HH * k;
  const pts = back ? [x - hw, y, x, y - hh, x + hw, y] : [x - hw, y, x, y + hh, x + hw, y];
  ctx.strokeStyle = PAL.rubble;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1] - 2);
  ctx.lineTo(pts[2], pts[3] - 2);
  ctx.lineTo(pts[4], pts[5] - 2);
  ctx.stroke();
  ctx.strokeStyle = shade(PAL.rubble, 1.2);
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawFold(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  diamond(ctx, x, y, 0.88, '#9fb36a');
  penWall(ctx, x, y, 0.85, true);
  openShed(ctx, x, y - 9, 0.3, 9, 3, PAL.thatch);
  const flock: [number, number][] = [
    [-0.2, 0.05],
    [0.15, -0.1],
    [0.05, 0.25],
    [-0.25, 0.3],
    [0.3, 0.2],
  ];
  flock.slice(0, 4 + (o.variant % 2)).forEach(([a, b], i) => {
    const [px, py] = onTile(x, y, a, b, 0.85);
    sheep(ctx, px, py + 2, t, i * 1.3, o.working);
  });
  penWall(ctx, x, y, 0.85, false);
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

/** Upright loom: two posts, a beam, coloured warp threads and a row of clay weights. */
function loom(ctx: Ctx, x: number, y: number, variant: number) {
  const warp = variant % 2 ? '#2f6fa8' : '#b5473a';
  ctx.fillStyle = warp;
  ctx.fillRect(x - 6, y - 19, 12, 11);
  ctx.fillStyle = shade(PAL.plasterWarm, 0.95);
  ctx.fillRect(x - 6, y - 19, 12, 4);
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x - 7, y - 22);
  ctx.moveTo(x + 8, y);
  ctx.lineTo(x + 7, y - 22);
  ctx.moveTo(x - 8, y - 20);
  ctx.lineTo(x + 8, y - 20);
  ctx.stroke();
  for (let i = 0; i < 5; i++) circle(ctx, x - 5 + i * 2.5, y - 6, 1, PAL.terracottaDark);
}

function drawWeaver(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // weaver's house with the loom set up in the courtyard and bolts of cloth
  groundShadow(ctx, x, y, 0.75);
  wall(ctx, x + 6, y - 6, 0.42, 14, PAL.plasterWarm);
  door(ctx, x + 6, y - 6, 0.42, 0.62);
  hipRoof(ctx, x + 6, y - 20, 0.42, 6);
  loom(ctx, x - 12, y + 4, o.variant);
  box(ctx, x + 14, y + 10, 0.1, 3, '#2f6fa8');
  box(ctx, x + 18, y + 8, 0.1, 3, '#f1e2c6');
  box(ctx, x + 16, y + 6.5, 0.1, 3, '#b5473a');
}

export const HOUSEHOLD_ART: Partial<Record<BuildingId, BuildingArt>> = {
  orchard: drawOrchard,
  vineyard: drawVineyard,
  fold: drawFold,
  mill: drawMill,
  winery: drawWinery,
  weaver: drawWeaver,
};
