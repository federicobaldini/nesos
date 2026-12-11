// Art for production buildings: gatherers, farms, workshops and the mine.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, pyramid, dome, hipRoof, wall, door, circle, groundShadow, smoke, type Ctx } from './primitives';
import { logs, amphora, ship, oliveTree } from './props';

function drawWoodcutter(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  groundShadow(ctx, x, y, 0.65);
  wall(ctx, x - 6, y - 4, 0.36, 11, PAL.plasterWarm);
  door(ctx, x - 6, y - 4, 0.36, 0.55, 7);
  hipRoof(ctx, x - 6, y - 15, 0.36, 5);
  // open woodshed: plank roof on two posts over stacked logs
  logs(ctx, x + 8, y + 3);
  logs(ctx, x + 13, y);
  box(ctx, x + 4, y + 8, 0.05, 11, PAL.woodDark);
  box(ctx, x + 19, y + 1, 0.05, 13, PAL.woodDark);
  poly(ctx, [x + 1, y - 2, x + 21, y - 12, x + 23, y - 10, x + 3, y], PAL.wood);
  poly(ctx, [x + 3, y, x + 23, y - 10, x + 23, y - 8.5, x + 3, y + 1.5], PAL.woodDark);
  // chopping block with an axe
  ctx.beginPath();
  ctx.ellipse(x - 13, y + 9, 3.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e0b57c';
  ctx.fill();
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x - 16.5, y + 9, 7, 3);
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 8);
  ctx.lineTo(x - 8, y + 1);
  ctx.stroke();
  poly(ctx, [x - 13.5, y + 9, x - 11, y + 5, x - 10, y + 8], '#9aa0a6');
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
  if (o.water) ship(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, false);
  groundShadow(ctx, x, y, 0.5);
  wall(ctx, x - 4, y - 2, 0.38, 10, PAL.plaster);
  door(ctx, x - 4, y - 2, 0.38, 0.62, 7);
  hipRoof(ctx, x - 4, y - 12, 0.38, 5);
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 6);
  ctx.lineTo(x + 8, y - 8);
  ctx.moveTo(x + 18, y + 1);
  ctx.lineTo(x + 18, y - 13);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(80,90,110,0.7)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 7 + i * 3);
    ctx.quadraticCurveTo(x + 13, y - 6 + i * 3, x + 18, y - 12 + i * 3);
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
  groundShadow(ctx, x, y, 0.7);
  wall(ctx, x - 3, y - 2, 0.55, 14, PAL.plasterWarm);
  door(ctx, x - 3, y - 2, 0.55, 0.3, 10);
  hipRoof(ctx, x - 3, y - 16, 0.55, 7);
  const a = o.working ? t * 2 : 0;
  ctx.beginPath();
  ctx.ellipse(x + 15, y + 4, 7, 3.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b5ab9b';
  ctx.fill();
  ctx.fillStyle = '#d8d0c2';
  ctx.fillRect(x + 15 + Math.cos(a) * 3 - 2, y - 2 + Math.sin(a) * 1.5, 4, 6);
  amphora(ctx, x - 16, y + 6);
  amphora(ctx, x - 9, y + 9, 0.85);
}

function drawSawmill(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // carpenter's workshop: open shed with a sawing trestle
  groundShadow(ctx, x, y, 0.7);
  wall(ctx, x - 4, y - 3, 0.45, 14, PAL.plaster);
  door(ctx, x - 4, y - 3, 0.45, 0.35, 9);
  hipRoof(ctx, x - 4, y - 17, 0.45, 6);
  box(ctx, x + 12, y + 4, 0.08, 6, PAL.woodDark);
  box(ctx, x + 4, y + 8, 0.08, 6, PAL.woodDark);
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 1);
  ctx.lineTo(x + 15, y - 5);
  ctx.stroke();
  const saw = o.working ? Math.sin(t * 7) * 3 : 0;
  poly(ctx, [x + 8 + saw, y - 4, x + 16 + saw, y - 8, x + 16 + saw, y - 6, x + 8 + saw, y - 1], '#c8ccd0');
  logs(ctx, x - 18, y + 4);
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
  // reed beds by the water, sheets of papyrus drying on a rack, a small workshop
  groundShadow(ctx, x, y, 0.7);
  diamond(ctx, x + 8, y + 4, 0.42, '#7fa36a');
  for (let i = 0; i < 9; i++) {
    const rx = x + 2 + (i % 3) * 5 + Math.floor(i / 3) * 1.5;
    const ry = y + 2 + Math.floor(i / 3) * 3;
    const sway = o.working ? Math.sin(t * 1.6 + i) * 0.8 : 0;
    ctx.strokeStyle = i % 2 ? '#5f8f4a' : '#6f9e55';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + sway, ry - 11);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(rx + sway, ry - 12, 2.2, 1.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8bb46a';
    ctx.fill();
  }
  wall(ctx, x - 10, y - 4, 0.3, 10, PAL.plasterWarm);
  door(ctx, x - 10, y - 4, 0.3, 0.6, 6);
  hipRoof(ctx, x - 10, y - 14, 0.3, 4);
  // drying rack
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 8);
  ctx.lineTo(x - 20, y - 4);
  ctx.moveTo(x - 6, y + 13);
  ctx.lineTo(x - 6, y + 1);
  ctx.moveTo(x - 20, y - 3);
  ctx.lineTo(x - 6, y + 2);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const sx = x - 18.5 + i * 4.5;
    const sy = y - 2 + i * 1.6;
    poly(ctx, [sx, sy, sx + 3.6, sy + 1.3, sx + 3.6, sy + 6.3, sx, sy + 5], '#f1e2b8');
  }
}

function drawFoundry(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // smelting furnace with a tall chimney, bellows and bronze ingots
  groundShadow(ctx, x, y, 0.7);
  wall(ctx, x - 4, y - 3, 0.45, 11, '#cfc3ad');
  hipRoof(ctx, x - 4, y - 14, 0.45, 5);
  box(ctx, x + 9, y - 1, 0.2, 19, '#b4835a');
  box(ctx, x + 9, y - 20, 0.24, 2.5, '#8a5f40');
  if (o.working) smoke(ctx, x + 9, y - 27, t);
  // furnace mouth
  ctx.beginPath();
  ctx.ellipse(x - 9, y + 1, 3.5, 4.5, 0, Math.PI, 0);
  ctx.fillStyle = o.working ? (Math.sin(t * 9) > 0 ? '#ffae42' : '#ff8c2a') : '#4a302a';
  ctx.fill();
  // oxhide ingots
  for (let i = 0; i < 3; i++) {
    const ix = x + 12 + (i % 2) * 2;
    const iy = y + 9 - i * 2.2;
    poly(ctx, [ix - 5, iy, ix, iy - 2, ix + 5, iy, ix, iy + 2], i % 2 ? '#b77a32' : '#c98b3c');
  }
  // anvil
  box(ctx, x - 17, y + 8, 0.08, 4, '#5a5a60');
  poly(ctx, [x - 21, y + 3, x - 13, y + 3, x - 14, y + 5, x - 20, y + 5], '#6d6d74');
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
