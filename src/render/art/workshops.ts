// Art for production buildings: gatherers, farms, workshops and the mine.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, pyramid, dome, gable, shedRoof, openShed, wall, door, leftRect, circle, groundShadow, smoke, type Ctx } from './primitives';
import { amphora, ship, oliveTree, woodpile, planks } from './props';

function drawWoodcutter(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // open lean-to over a tall woodpile, a chopping block with an axe out front
  groundShadow(ctx, x, y, 0.7);
  woodpile(ctx, x - 12, y + 4, 4);
  woodpile(ctx, x + 6, y - 5, 3);
  openShed(ctx, x - 1, y - 3, 0.6, 18, 6, PAL.wood);
  ctx.beginPath();
  ctx.ellipse(x + 12, y + 11, 3.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e0b57c';
  ctx.fill();
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x + 8.5, y + 11, 7, 3);
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 13, y + 10);
  ctx.lineTo(x + 17, y + 3);
  ctx.stroke();
  poly(ctx, [x + 11.5, y + 11, x + 14, y + 7, x + 15, y + 10], '#9aa0a6');
}

function drawQuarry(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  diamond(ctx, x, y, 0.85, '#dcd6ca');
  diamond(ctx, x, y + 1, 0.6, '#c4bcae');
  box(ctx, x - 8, y + 2, 0.16, 6, PAL.marble);
  box(ctx, x + 7, y + 3, 0.16, 6, '#ece7dd');
  box(ctx, x + 1, y - 3, 0.16, 9, '#f8f6f0');
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 2);
  ctx.lineTo(x + 14, y - 26);
  ctx.lineTo(x + 2, y - 22);
  ctx.stroke();
  const swing = o.working ? Math.sin(t * 2) * 3 : 0;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 3, y - 22);
  ctx.lineTo(x + 3 + swing, y - 12);
  ctx.stroke();
}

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

function drawFishery(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // reed-thatched net hut on the shore, nets hung to dry between tall poles
  if (o.water) ship(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, false);
  groundShadow(ctx, x, y, 0.55);
  box(ctx, x - 8, y - 3, 0.36, 9, PAL.wood);
  door(ctx, x - 8, y - 3, 0.36, 0.6, 7);
  gable(ctx, x - 8, y - 12, 0.4, 10, PAL.thatch, PAL.wood);
  const poles: [number, number][] = [
    [2, 10],
    [12, 5],
    [22, 0],
  ];
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const [px, py] of poles) {
    ctx.moveTo(x + px, y + py);
    ctx.lineTo(x + px, y + py - 20);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,80,100,0.75)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 9 + i * 3);
    ctx.quadraticCurveTo(x + 7, y - 9 + i * 3, x + 12, y - 14 + i * 3);
    ctx.quadraticCurveTo(x + 17, y - 14 + i * 3, x + 22, y - 19 + i * 3);
    ctx.stroke();
  }
}

function drawOlivegrove(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  diamond(ctx, x, y, 0.9, '#b9a36f');
  const spots: [number, number][] = [
    [-0.25, -0.25],
    [0.25, -0.25],
    [-0.25, 0.25],
    [0.25, 0.25],
  ];
  for (const [a, b] of spots) oliveTree(ctx, x + (a - b) * HW * 0.9, y + (a + b) * HH * 0.9 + 2, o.working ? t : 0);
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

function drawSawmill(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // carpenter's timber workshop under a plank lean-to, stacks of boards and a sawing trestle in the yard
  groundShadow(ctx, x, y, 0.72);
  wall(ctx, x + 4, y - 6, 0.42, 13, PAL.wood);
  for (let i = 1; i < 4; i++) leftRect(ctx, x + 4, y - 6, 0.42, i / 4 - 0.01, i / 4 + 0.01, 3, 13, PAL.woodDark);
  door(ctx, x + 4, y - 6, 0.42, 0.5, 9);
  shedRoof(ctx, x + 4, y - 19, 0.5, 6, '#8a6342');
  planks(ctx, x - 20, y - 2, 4);
  planks(ctx, x + 6, y + 4, 3);
  box(ctx, x - 6, y + 12, 0.07, 6, PAL.woodDark);
  box(ctx, x - 14, y + 8, 0.07, 6, PAL.woodDark);
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 17, y + 2);
  ctx.lineTo(x - 2, y + 9);
  ctx.stroke();
  const saw = o.working ? Math.sin(t * 7) * 3 : 0;
  poly(ctx, [x - 10 + saw, y - 2, x - 9 + saw, y - 3, x - 6 + saw, y + 8, x - 7 + saw, y + 9], '#c8ccd0');
}

function drawKiln(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  groundShadow(ctx, x, y, 0.7);
  box(ctx, x, y + 2, 0.62, 4, '#b9ab92');
  dome(ctx, x - 2, y - 2, 15, PAL.ochre);
  ctx.beginPath();
  ctx.ellipse(x - 8, y + 1, 4, 5, 0, Math.PI, 0);
  ctx.fillStyle = o.working ? '#ffae42' : '#4a302a';
  ctx.fill();
  box(ctx, x + 6, y - 14, 0.1, 14, '#9c7451');
  if (o.working) smoke(ctx, x + 6, y - 30, t);
  amphora(ctx, x + 16, y + 7, 0.9);
  for (let i = 0; i < 2; i++) box(ctx, x + 18, y - 1 - i * 3, 0.16, 3, PAL.terracotta);
}

function drawMine(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // hillside with a timbered adit, a heap of ore and a hand cart
  groundShadow(ctx, x, y, 0.8);
  pyramid(ctx, x - 2, y - 1, 0.78, 20, '#bfb29e');
  poly(ctx, [x - 16, y + 1, x - 6, y + 6, x - 6, y - 6, x - 16, y - 10], '#a99c87');
  poly(ctx, [x - 14, y + 1.5, x - 8, y + 4.5, x - 8, y - 4, x - 14, y - 7], '#2b2420');
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 1.5);
  ctx.lineTo(x - 15, y - 8);
  ctx.lineTo(x - 7, y - 4.5);
  ctx.lineTo(x - 7, y + 5);
  ctx.stroke();
  for (const [dx, dy, c] of [
    [4, 6, '#7a5a46'],
    [8, 4, '#8a6a55'],
    [6, 2, '#6d4f3e'],
    [10, 7, '#8a6a55'],
  ] as [number, number, string][])
    circle(ctx, x + dx, y + dy, 3, c);
  circle(ctx, x + 6, y + 4, 0.9, '#4fa08a');
  circle(ctx, x + 9.5, y + 6, 0.8, '#4fa08a');
  box(ctx, x + 18, y + 2, 0.14, 4, PAL.wood);
  circle(ctx, x + 16, y + 4, 2, PAL.woodDark);
  if (o.working) circle(ctx, x - 11, y - 2, 1.1 + Math.sin(t * 6) * 0.3, '#ffb347');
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
  // squat rubble-stone forge with a flat roof and a tall brick chimney, bronze ingots and an anvil outside
  groundShadow(ctx, x, y, 0.75);
  box(ctx, x - 4, y - 3, 0.5, 11, PAL.rubble);
  box(ctx, x - 4, y - 14, 0.54, 2, '#857d71');
  box(ctx, x + 8, y - 2, 0.26, 30, '#b4835a');
  box(ctx, x + 8, y - 32, 0.3, 3, '#8a5f40');
  if (o.working) smoke(ctx, x + 8, y - 38, t);
  ctx.beginPath();
  ctx.ellipse(x - 10, y + 1, 3.5, 4.5, 0, Math.PI, 0);
  ctx.fillStyle = o.working ? (Math.sin(t * 9) > 0 ? '#ffae42' : '#ff8c2a') : '#4a302a';
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const ix = x + 13 + (i % 2) * 2;
    const iy = y + 10 - i * 2.2;
    poly(ctx, [ix - 5, iy, ix, iy - 2, ix + 5, iy, ix, iy + 2], i % 2 ? '#b77a32' : '#c98b3c');
  }
  box(ctx, x - 18, y + 9, 0.08, 4, '#5a5a60');
  poly(ctx, [x - 22, y + 4, x - 14, y + 4, x - 15, y + 6, x - 21, y + 6], '#6d6d74');
}

export const WORK_ART: Partial<Record<BuildingId, BuildingArt>> = {
  woodcutter: drawWoodcutter,
  quarry: drawQuarry,
  garden: drawGarden,
  fishery: drawFishery,
  olivegrove: drawOlivegrove,
  oilpress: drawOilpress,
  sawmill: drawSawmill,
  kiln: drawKiln,
  mine: drawMine,
  papermaker: drawPapermaker,
  foundry: drawFoundry,
};
