// Art for production buildings: farms, the fishery and the workshops.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, dome, gable, openShed, wall, leftRect, rightRect, circle, groundShadow, smoke, line, drum, disc, type Ctx } from './primitives';
import { amphora, ship, oliveTree, planks, portico } from './props';

/** Inside of a chimney or flue, seen from above. */
const FLUE_DARK = '#33261f';

function drawGarden(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // barley field
  diamond(ctx, x, y + 1, 0.92, '#8a5a34');
  diamond(ctx, x, y, 0.88, '#b08a4a');
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const a = (i + 0.5) / 5 - 0.5;
      const b = (j + 0.5) / 5 - 0.5;
      const px = x + (a - b) * HW * 0.88;
      const py = y + (a + b) * HH * 0.88;
      const sway = o.working ? Math.sin(t * 2 + i * 0.7 + j) * 1.2 : 0;
      ctx.strokeStyle = shade(PAL.barley, 0.85);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + sway, py - 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(px + sway, py - 8, 1.3, 2.4, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = PAL.barley;
      ctx.fill();
    }
}

/** Rowing boat pulled up on the shore, lying along the bottom-right axis. */
function beachedBoat(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 2, 13, 4.5, 0.46, 0, Math.PI * 2);
  ctx.fill();
  poly(ctx, [x - 13, y - 10, x - 10, y - 3, x + 6, y + 5, x + 12, y + 1.5, x + 4, y + 1, x - 8, y - 5], PAL.hull);
  poly(ctx, [x - 13, y - 10, x - 2, y - 7.5, x + 12, y + 1.5, x + 4, y + 1.5, x - 8, y - 4.5], '#a9764a');
  poly(ctx, [x - 10, y - 8.2, x - 2, y - 6, x + 8.5, y + 0.6, x + 4, y + 0.3, x - 6.5, y - 5], '#5f4330');
  line(ctx, 1.3, '#c79a66', [x - 5.5, y - 4.4, x - 1.5, y - 6]);
  line(ctx, 1.3, '#c79a66', [x, y - 1.6, x + 4, y - 2.8]);
  line(ctx, 1.1, PAL.terracotta, [x - 12, y - 7.4, x - 8.6, y - 3.4, x + 4.6, y + 2.8, x + 10.5, y + 1.9]);
}

/** Octopus hung by the head to dry in the sun. */
function dryingOctopus(ctx: Ctx, x: number, y: number) {
  for (const d of [-2.2, -0.8, 0.8, 2.2]) line(ctx, 0.9, '#a3505c', [x + d * 0.4, y + 2.5, x + d, y + 6, x + d * 1.3, y + 9]);
  circle(ctx, x, y + 2, 1.9, '#b8616b');
}

/** Net hung between poles, cork floats along its foot and the catch drying on the rope. */
function dryingNet(ctx: Ctx, x: number, y: number) {
  const span = 9;
  const bays = 2;
  for (let i = bays; i >= 0; i--) line(ctx, 1.5, PAL.woodDark, [x + i * span, y - i * span / 2, x + i * span, y - i * span / 2 - 20]);
  for (let i = 0; i < bays; i++) {
    const x0 = x + i * span;
    const y0 = y - i * span / 2 - 18;
    ctx.beginPath();
    for (let row = 0; row <= 5; row++) {
      ctx.moveTo(x0, y0 + row * 2.6);
      ctx.quadraticCurveTo(x0 + span / 2, y0 + row * 2.6 + 0.5, x0 + span, y0 + row * 2.6 - span / 2);
    }
    for (let c = 1; c < 4; c++) {
      ctx.moveTo(x0 + (c * span) / 4, y0 - c * 1.1 + 1.2);
      ctx.lineTo(x0 + (c * span) / 4, y0 - c * 1.1 + 14);
    }
    ctx.strokeStyle = 'rgba(62,84,112,0.75)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    for (let c = 0; c < 4; c++) circle(ctx, x0 + 1 + (c * span) / 4, y0 + 13.4 - c * 1.1, 1.1, PAL.ochre);
    dryingOctopus(ctx, x0 + span / 2, y0 - 1.6);
  }
}

function drawFishery(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // fisherman's plastered hut under thatch, his boat pulled ashore, nets and octopus drying, a basket of fish
  if (o.water) ship(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, false);
  groundShadow(ctx, x, y, 0.75);
  wall(ctx, x - 4, y - 6, 0.42, 11, PAL.plaster);
  leftRect(ctx, x - 4, y - 6, 0.42, 0.37, 0.63, 0, 8.5, PAL.aegean);
  gable(ctx, x - 4, y - 17, 0.5, 9, PAL.thatch, PAL.plaster);
  dryingNet(ctx, x + 6, y + 8);
  beachedBoat(ctx, x - 12, y + 8);
  drum(ctx, x + 3, y + 13, 2.8, 3.6, 3, '#a9793f');
  for (const dx of [-1.5, 0.2, 1.8]) line(ctx, 1.3, '#a9c0cf', [x + 3 + dx - 1.2, y + 10.4, x + 3 + dx + 1, y + 8.8]);
}

/** Dry-stone wall along the two front edges of a footprint, holding up a terrace `h` px high. */
function terrace(ctx: Ctx, x: number, y: number, k: number, h: number, soil: string) {
  box(ctx, x, y, k, h, PAL.rubble);
  diamond(ctx, x, y - h, k, '#b5ab9c');
  diamond(ctx, x, y - h, k - 0.07, soil);
  for (let i = 1; i < 8; i++) {
    const u = i / 8;
    const v = i % 2 ? 0 : h / 2;
    leftRect(ctx, x, y, k, u - 0.006, u + 0.006, v, v + h / 2, shade(PAL.rubble, 0.65));
    rightRect(ctx, x, y, k, u - 0.006, u + 0.006, v, v + h / 2, shade(PAL.rubble, 0.5));
  }
}

function drawOlivegrove(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // old olive trees on two dry-stone terraces, a harvest cloth under one of them and a basket of olives
  const sway = o.working ? t : 0;
  terrace(ctx, x, y + 1, 0.9, 3, '#b9a56c');
  terrace(ctx, x, y - 8, 0.42, 4, '#c2ae75');
  oliveTree(ctx, x, y - 11, sway, 1.1);
  oliveTree(ctx, x - 17, y, sway, 1);
  diamond(ctx, x + 16, y - 0.5, 0.26, '#eee3c8');
  for (const [dx, dy] of [[11, 0], [14, 1.6], [19, 1], [21, -0.8], [17, 2.2]]) circle(ctx, x + dx, y + dy, 0.7, '#3f3a52');
  oliveTree(ctx, x + 16, y - 1, sway, 1);
  oliveTree(ctx, x - 3, y + 8.5, sway, 1.05);
  drum(ctx, x + 8, y + 6.5, 2.4, 3.1, 3.5, '#a9793f');
  disc(ctx, x + 8, y + 3, 2.4, '#4a4560');
}

function drawOilpress(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // beam press: a long lever weighted with stones squeezes stacked olive baskets; a millstone crushes the fruit
  groundShadow(ctx, x, y, 0.75);
  openShed(ctx, x + 6, y - 8, 0.36, 12, 4, PAL.thatch);
  box(ctx, x - 17, y - 2, 0.08, 22, PAL.woodDark);
  ctx.beginPath();
  ctx.ellipse(x - 5, y + 3, 6, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b5ab9b';
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x - 5, y + 1 - i * 2.6, 4, 1.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? '#7a6a45' : '#8d7b50';
    ctx.fill();
  }
  const bob = o.working ? Math.sin(t * 1.5) * 2 : 0;
  const endX = x + 20;
  const endY = y - 6 + bob;
  ctx.strokeStyle = PAL.wood;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 20);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.strokeStyle = '#5a4434';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(endX - 2, endY);
  ctx.lineTo(endX - 2, endY + 7);
  ctx.stroke();
  box(ctx, endX - 2, endY + 11, 0.13, 5, PAL.rubble);
  const a = o.working ? t * 2 : 0;
  ctx.beginPath();
  ctx.ellipse(x + 8, y + 9, 6, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b5ab9b';
  ctx.fill();
  ctx.fillStyle = '#d8d0c2';
  ctx.fillRect(x + 8 + Math.cos(a) * 2.5 - 2, y + 4 + Math.sin(a) * 1.2, 4, 5);
  amphora(ctx, x - 18, y + 8, 0.8);
  amphora(ctx, x - 12, y + 11, 0.75);
}

/** Log across two trestles with a frame saw cutting through it; `stroke` px moves the saw. */
function sawingTrestle(ctx: Ctx, x: number, y: number, stroke: number) {
  for (const d of [-6, 6]) box(ctx, x + d, y + d / 2 + 2, 0.08, 6, PAL.woodDark);
  line(ctx, 5, '#7e5130', [x - 11, y - 10.5, x + 10, y]);
  line(ctx, 1.8, '#9a6a43', [x - 11, y - 11.7, x + 10, y - 1.2]);
  circle(ctx, x + 10, y, 2.5, '#7e5130');
  circle(ctx, x + 10, y, 1.8, '#e0b57c');
  // the blade crosses the log, stretched between the two arms of the frame
  const sx = x - 1 + stroke;
  const sy = y - 6 - stroke / 2;
  line(ctx, 1.6, '#c8ccd0', [sx - 7, sy + 3.5, sx + 7, sy - 3.5]);
  line(ctx, 1.3, PAL.woodDark, [sx - 7, sy + 4.3, sx - 7, sy - 5]);
  line(ctx, 1.3, PAL.woodDark, [sx + 7, sy - 2.7, sx + 7, sy - 12]);
  line(ctx, 1.3, PAL.woodDark, [sx - 7, sy - 4, sx + 7, sy - 11]);
}

function drawSawmill(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // carpenters' portico, a log being sawn in the yard and the boards stacked beside it
  groundShadow(ctx, x, y, 0.75);
  portico(ctx, x + 4, y - 6, 0.48, 14);
  planks(ctx, x + 11, y + 3, 4);
  sawingTrestle(ctx, x - 9, y + 8, o.working ? Math.sin(t * 7) * 2.5 : 0);
}

/** Round clay flue on the crown of a dome: (x, y) is the centre of its foot. */
function clayVent(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 3.6, 3.6, 6, PAL.ochre);
  drum(ctx, x, y - 6, 4.5, 4.5, 1.8, '#b98350');
  disc(ctx, x, y - 7.8, 2.9, FLUE_DARK);
}

/** Clay shaft furnace narrowing towards its open mouth, bound with two hoops; (x, y) is the centre of its foot. */
function shaftFurnace(ctx: Ctx, x: number, y: number) {
  const clay = '#c08a5c';
  drum(ctx, x, y, 7.5, 6.4, 6, clay);
  drum(ctx, x, y - 6, 6.9, 6.8, 1.3, '#8f5c3a');
  drum(ctx, x, y - 7.3, 6.2, 5, 7, clay);
  drum(ctx, x, y - 14.3, 5.7, 5.7, 1.8, '#8f5c3a');
  disc(ctx, x, y - 16.1, 4.1, FLUE_DARK);
}

function drawKiln(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  groundShadow(ctx, x, y, 0.7);
  box(ctx, x, y + 2, 0.62, 4, '#b9ab92');
  dome(ctx, x - 2, y - 2, 15, PAL.ochre);
  ctx.beginPath();
  ctx.ellipse(x - 8, y + 1, 4, 5, 0, Math.PI, 0);
  ctx.fillStyle = o.working ? '#ffae42' : '#4a302a';
  ctx.fill();
  clayVent(ctx, x - 2, y - 15.5);
  if (o.working) smoke(ctx, x - 2, y - 25, t);
  for (let i = 0; i < 2; i++) box(ctx, x + 19, y + 1 - i * 3, 0.16, 3, PAL.terracotta);
  amphora(ctx, x + 12, y + 11, 0.9);
}

function drawPapermaker(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // reed beds by the water and long racks of papyrus sheets drying in the sun, under a thatched lean-to
  groundShadow(ctx, x, y, 0.75);
  openShed(ctx, x - 8, y - 6, 0.34, 11, 4, PAL.thatch);
  diamond(ctx, x + 10, y + 3, 0.42, '#7fa36a');
  for (let i = 0; i < 12; i++) {
    const rx = x + 2 + (i % 4) * 5 + Math.floor(i / 4) * 1.5;
    const ry = y + Math.floor(i / 4) * 3;
    const sway = o.working ? Math.sin(t * 1.6 + i) * 0.8 : 0;
    ctx.strokeStyle = i % 2 ? '#5f8f4a' : '#6f9e55';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + sway, ry - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(rx + sway, ry - 13, 2.2, 1.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8bb46a';
    ctx.fill();
  }
  dryingRack(ctx, x - 24, y + 2);
  dryingRack(ctx, x - 14, y + 8);
}

/** Two posts and a line with papyrus sheets hung on it, running toward the bottom-right. */
function dryingRack(ctx: Ctx, x: number, y: number) {
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 13);
  ctx.moveTo(x + 18, y + 9);
  ctx.lineTo(x + 18, y - 4);
  ctx.moveTo(x, y - 12);
  ctx.lineTo(x + 18, y - 3);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const sx = x + 1.5 + i * 4.2;
    const sy = y - 11 + i * 2.1;
    poly(ctx, [sx, sy, sx + 3.6, sy + 1.8, sx + 3.6, sy + 8.8, sx, sy + 7], i % 2 ? '#f1e2b8' : '#f7ecc9');
  }
}

function drawFoundry(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // squat rubble-stone forge with a flat clay roof and the shaft furnace rising through it, bronze ingots and an anvil outside
  groundShadow(ctx, x, y, 0.75);
  box(ctx, x - 4, y - 3, 0.5, 11, PAL.rubble);
  box(ctx, x - 4, y - 14, 0.54, 2, '#cdb78f');
  shaftFurnace(ctx, x - 4, y - 18);
  if (o.working) smoke(ctx, x - 4, y - 37, t);
  // the hearth, under a stone lintel
  const ember = o.working ? (Math.sin(t * 9) > 0 ? '#ffae42' : '#ff8c2a') : '#4a302a';
  leftRect(ctx, x - 4, y - 3, 0.5, 0.31, 0.69, 0, 8.5, PAL.limestone);
  leftRect(ctx, x - 4, y - 3, 0.5, 0.37, 0.63, 0, 6.5, ember);
  for (let i = 0; i < 3; i++) {
    const ix = x + 13 + (i % 2) * 2;
    const iy = y + 10 - i * 2.2;
    poly(ctx, [ix - 5, iy, ix, iy - 2, ix + 5, iy, ix, iy + 2], i % 2 ? '#b77a32' : '#c98b3c');
  }
  box(ctx, x - 18, y + 9, 0.08, 4, '#5a5a60');
  poly(ctx, [x - 22, y + 4, x - 14, y + 4, x - 15, y + 6, x - 21, y + 6], '#6d6d74');
}

export const WORK_ART: Partial<Record<BuildingId, BuildingArt>> = {
  garden: drawGarden,
  fishery: drawFishery,
  olivegrove: drawOlivegrove,
  oilpress: drawOilpress,
  sawmill: drawSawmill,
  kiln: drawKiln,
  papermaker: drawPapermaker,
  foundry: drawFoundry,
};
