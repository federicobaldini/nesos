// Art for the ornaments: cypress garden, roadside shrine, fountain and bronze statue.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, shade, poly, diamond, box, circle, groundShadow, type Ctx } from './primitives';
import { amphora } from './props';

const FLOWERS = ['#e86a5a', '#f2c14e', '#f4eee0', '#b46ab4'];

function cypress(ctx: Ctx, x: number, y: number, s: number) {
  ctx.fillStyle = PAL.woodDark;
  ctx.fillRect(x - 1, y - 3, 2, 3);
  ctx.beginPath();
  ctx.ellipse(x, y - 15 * s, 4.5 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAL.cypress;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - 1.5, y - 17 * s, 2 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(PAL.cypress, 1.25);
  ctx.fill();
}

function flowerBed(ctx: Ctx, x: number, y: number, k: number, seed: number) {
  diamond(ctx, x, y, k, '#7a5a3a');
  for (let i = 0; i < 9; i++) {
    const a = ((i * 37 + seed) % 9) / 9 - 0.45;
    const b = ((i * 53 + seed * 3) % 9) / 9 - 0.45;
    circle(ctx, x + (a - b) * 32 * k, y + (a + b) * 16 * k, 1.5, FLOWERS[(i + seed) % FLOWERS.length]);
  }
}

function drawCypresses(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  diamond(ctx, x, y, 0.86, '#8fb060');
  flowerBed(ctx, x + 6, y + 5, 0.32, o.variant % 4);
  cypress(ctx, x - 10, y - 3, 1);
  cypress(ctx, x + 2, y - 7, 1.2);
  cypress(ctx, x - 4, y + 6, 0.85);
}

function drawShrine(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // a herm: square marble pillar with a bearded head, garlands and offerings at its foot
  groundShadow(ctx, x, y, 0.4);
  box(ctx, x, y, 0.26, 3, PAL.limestone);
  box(ctx, x, y - 3, 0.12, 16, PAL.marble);
  circle(ctx, x, y - 23, 3.4, PAL.marble);
  circle(ctx, x - 0.8, y - 20.5, 2.2, PAL.marbleShade);
  ctx.strokeStyle = '#5a984a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y - 14, 4, 0.2, Math.PI - 0.2);
  ctx.stroke();
  circle(ctx, x - 7, y + 3, 1.6, FLOWERS[0]);
  circle(ctx, x - 5, y + 4.5, 1.6, FLOWERS[1]);
  amphora(ctx, x + 7, y + 3, 0.55);
}

function drawFountain(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // marble basin with a pillar and a lion-head spout pouring water
  groundShadow(ctx, x, y, 0.6);
  box(ctx, x, y, 0.5, 5, PAL.marble);
  diamond(ctx, x, y - 5, 0.42, '#6fa8cf');
  const ripple = (Math.sin(t * 3) + 1) / 2;
  ctx.globalAlpha = 0.5;
  diamond(ctx, x + 3, y - 4.5, 0.1 + ripple * 0.12, '#cfe6f3');
  ctx.globalAlpha = 1;
  box(ctx, x - 6, y - 7, 0.14, 18, PAL.marbleShade);
  circle(ctx, x - 3, y - 18, 2.2, PAL.ochre);
  ctx.strokeStyle = '#9fd0ec';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([3, 2]);
  ctx.lineDashOffset = -t * 12;
  ctx.beginPath();
  ctx.moveTo(x - 1, y - 18);
  ctx.quadraticCurveTo(x + 3, y - 17, x + 3, y - 6);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStatue(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // a striding bronze hero with a raised spear on a stepped marble plinth
  groundShadow(ctx, x, y, 0.45);
  box(ctx, x, y, 0.36, 3, PAL.marbleShade);
  box(ctx, x, y - 3, 0.26, 9, PAL.marble);
  const top = y - 12;
  const bronze = '#a07a45';
  ctx.strokeStyle = shade(bronze, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 1.5, top);
  ctx.lineTo(x - 3, top - 8);
  ctx.moveTo(x + 1.5, top);
  ctx.lineTo(x + 2, top - 8);
  ctx.stroke();
  poly(ctx, [x - 3.5, top - 8, x + 3, top - 8, x + 3.5, top - 17, x - 3.5, top - 17], bronze);
  circle(ctx, x, top - 20, 2.6, bronze);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = bronze;
  ctx.beginPath();
  ctx.moveTo(x + 3, top - 16);
  ctx.lineTo(x + 7, top - 21);
  ctx.stroke();
  ctx.strokeStyle = shade(bronze, 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 7, top - 8);
  ctx.lineTo(x + 7, top - 30);
  ctx.stroke();
}

export const DECOR_ART: Partial<Record<BuildingId, BuildingArt>> = {
  cypresses: drawCypresses,
  shrine: drawShrine,
  fountain: drawFountain,
  statue: drawStatue,
};
