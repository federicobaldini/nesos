// Art for homes, the Agora and civic buildings: houses, storehouse, harbor, learning and the beacon tower.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import { drawPerson } from './people';
import type { BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, pyramid, gable, leftRect, rightRect, hipRoof, wall, door, circle, groundShadow, flag, type Ctx } from './primitives';
import { logs, sack, amphora, ship, column, colonnade, statue, oliveTree } from './props';

function drawHouse(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // courtyard house: low walled yard in front, living rooms with a tiled roof at the back
  const wc = o.variant % 2 ? PAL.plaster : PAL.plasterWarm;
  groundShadow(ctx, x, y, 0.72);
  wall(ctx, x, y, 0.68, 6, wc);
  diamond(ctx, x, y - 6, 0.58, '#dcc79c');
  rightRect(ctx, x, y, 0.68, 0.5, 0.68, 0, 6, '#cdb58a');
  const hx = x + 4;
  const hy = y - 6;
  if (o.variant % 3 === 1) {
    // portico on wooden posts in front of the rooms
    for (const u of [0.15, 0.85]) column(ctx, hx - 15 + u * 13 - 1, hy + u * 6.5 + 7, 12, 1.4);
  }
  wall(ctx, hx, hy, 0.42, 14, wc);
  door(ctx, hx, hy, 0.42, 0.62);
  leftRect(ctx, hx, hy, 0.42, 0.22, 0.32, 9, 12, '#3b3430');
  rightRect(ctx, hx, hy, 0.42, 0.45, 0.55, 9, 12, '#3b3430');
  if (o.variant % 3 === 2) {
    // flat roof terrace with a vine pergola
    box(ctx, hx, hy - 14, 0.42, 2, wc);
    ctx.strokeStyle = PAL.wood;
    ctx.lineWidth = 1.4;
    for (const dx of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(hx + dx, hy - 16 + Math.abs(dx) / 4);
      ctx.lineTo(hx + dx, hy - 25 + Math.abs(dx) / 4);
      ctx.stroke();
    }
    poly(ctx, [hx - 9, hy - 25, hx, hy - 29, hx + 9, hy - 25, hx, hy - 21], 'rgba(110,145,65,0.9)');
  } else {
    hipRoof(ctx, hx, hy - 14, o.variant % 3 === 1 ? 0.52 : 0.42, 6);
  }
  amphora(ctx, x - 11, y + 2, 0.75);
  if (o.variant % 2) oliveTree(ctx, x - 3, y + 6, 0, 0.45);
}

function drawStorehouse(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // long storehouse with a wide door, sacks and amphorae waiting outside
  groundShadow(ctx, x, y, 0.75);
  wall(ctx, x - 2, y - 3, 0.6, 13, PAL.plasterWarm);
  leftRect(ctx, x - 2, y - 3, 0.6, 0.35, 0.65, 0, 9.5, shade(PAL.limestone, 0.95));
  leftRect(ctx, x - 2, y - 3, 0.6, 0.38, 0.62, 0, 8.5, PAL.woodDark);
  rightRect(ctx, x - 2, y - 3, 0.6, 0.3, 0.42, 8, 10.5, '#3b3430');
  rightRect(ctx, x - 2, y - 3, 0.6, 0.62, 0.74, 8, 10.5, '#3b3430');
  hipRoof(ctx, x - 2, y - 16, 0.6, 6);
  for (const [dx, dy] of [
    [-17, 7],
    [-12, 9.5],
  ])
    sack(ctx, x + dx, y + dy);
  amphora(ctx, x + 14, y + 6, 0.8);
  amphora(ctx, x + 19, y + 3, 0.7);
  box(ctx, x + 9, y + 10, 0.12, 5, PAL.wood);
}

function drawHarbor(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  if (o.water) ship(ctx, x + o.water.x * 0.95, y + o.water.y * 0.95 + 10, t, true);
  box(ctx, x, y + 2, 0.85, 4, '#ddd3bf');
  ctx.strokeStyle = 'rgba(120,100,70,0.3)';
  ctx.lineWidth = 1;
  const k = 0.85;
  for (let i = 1; i < 5; i++) {
    const b = i / 5 - 0.5;
    const sx = x + (-0.5 - b) * HW * k;
    const sy = y - 2 + (-0.5 + b) * HH * k;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + HW * k, sy + HH * k);
    ctx.stroke();
  }
  amphora(ctx, x - 10, y, 0.9);
  amphora(ctx, x - 4, y + 3, 0.8);
  amphora(ctx, x + 6, y - 1, 0.85);
  box(ctx, x + 14, y + 2, 0.06, 5, '#5a4a3c');
}

function drawScriptorium(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // a quiet house of scribes: portico, tiled roof, scroll racks inside
  groundShadow(ctx, x, y, 0.7);
  wall(ctx, x + 2, y - 4, 0.5, 15, PAL.plaster);
  rightRect(ctx, x + 2, y - 4, 0.5, 0.25, 0.4, 8, 12, '#3b3430');
  rightRect(ctx, x + 2, y - 4, 0.5, 0.6, 0.75, 8, 12, '#3b3430');
  leftRect(ctx, x + 2, y - 4, 0.5, 0.15, 0.85, 1, 11, '#6e4a2f');
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const u = 0.22 + i * 0.18;
      const px = x + 2 - 16 + u * 16;
      const py = y - 4 + u * 8 - 3 - j * 3;
      circle(ctx, px, py, 1.2, '#f1e2b8');
    }
  colonnade(ctx, x + 2, y - 1, 0.62, 15, 3, 'left');
  hipRoof(ctx, x + 2, y - 19, 0.64, 6);
  amphora(ctx, x + 18, y + 6, 0.65);
}

function drawSchool(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // small stoa where a teacher reads to pupils seated on benches
  groundShadow(ctx, x, y, 0.8);
  diamond(ctx, x, y + 1, 0.8, '#e2d6bf');
  wall(ctx, x + 4, y - 6, 0.5, 13, PAL.plasterWarm);
  door(ctx, x + 4, y - 6, 0.5, 0.5, 9);
  colonnade(ctx, x + 4, y - 2, 0.62, 13, 3, 'left');
  hipRoof(ctx, x + 4, y - 19, 0.62, 6);
  // benches with pupils
  for (let i = 0; i < 2; i++) {
    const bx = x - 14 + i * 9;
    const by = y + 6 + i * 4.5;
    poly(ctx, [bx - 5, by, bx + 3, by + 4, bx + 3, by + 5.5, bx - 5, by + 1.5], PAL.wood);
    drawPerson(ctx, bx - 1, by + 1, o.working ? t : 0, i + 2, 'idle');
  }
  // wax tablet on an easel
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 10);
  ctx.lineTo(x + 16, y + 1);
  ctx.moveTo(x + 19, y + 10);
  ctx.lineTo(x + 17, y + 1);
  ctx.stroke();
  poly(ctx, [x + 13, y - 3, x + 20, y - 1, x + 20, y + 4, x + 13, y + 2], '#9c7451');
  poly(ctx, [x + 14, y - 2, x + 19, y - 0.5, x + 19, y + 3, x + 14, y + 1.5], '#e0c48c');
}

function drawAcademy(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // marble hall with a colonnade, an olive grove and a philosopher's statue
  groundShadow(ctx, x, y, 0.95);
  box(ctx, x, y + 1, 0.9, 3, PAL.marbleShade);
  wall(ctx, x + 3, y - 5, 0.55, 18, PAL.marble);
  colonnade(ctx, x + 3, y - 2, 0.72, 17, 4, 'both');
  hipRoof(ctx, x + 3, y - 22, 0.74, 8);
  oliveTree(ctx, x - 20, y + 4, o.working ? t : 0, 0.7);
  oliveTree(ctx, x - 10, y + 10, o.working ? t : 0, 0.6);
  statue(ctx, x + 16, y + 9);
}

function drawLighthouse(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // beacon tower with a fire brazier
  groundShadow(ctx, x, y, 0.55);
  box(ctx, x, y, 0.5, 8, PAL.marbleShade);
  box(ctx, x, y - 8, 0.38, 20, PAL.marble);
  box(ctx, x, y - 28, 0.3, 16, PAL.marble);
  leftRect(ctx, x, y - 8, 0.38, 0.4, 0.6, 8, 14, '#3b3430');
  leftRect(ctx, x, y - 28, 0.3, 0.4, 0.6, 6, 11, '#3b3430');
  const top = y - 44;
  box(ctx, x, top, 0.34, 3, PAL.blackFigure);
  const f = 1 + Math.sin(t * 12) * 0.15;
  if (o.working) {
    const glow = ctx.createRadialGradient(x, top - 8, 0, x, top - 8, 30);
    glow.addColorStop(0, 'rgba(255,200,90,0.5)');
    glow.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, top - 38, 60, 60);
    poly(ctx, [x - 6, top - 3, x + 6, top - 3, x + Math.sin(t * 9) * 2, top - 18 * f], '#ff8c2a');
    poly(ctx, [x - 3, top - 3, x + 3, top - 3, x + Math.sin(t * 11), top - 10 * f], '#ffe066');
  }
}

function drawAgora(ctx: Ctx, x: number, y: number, t: number, stage: number) {
  if (stage === 0) {
    // settlers' camp: striped tent + campfire
    groundShadow(ctx, x - 4, y - 2, 0.5);
    pyramid(ctx, x - 5, y - 2, 0.5, 26, '#f3ead8');
    for (let i = 0; i < 3; i++) {
      const u = 0.15 + i * 0.3;
      poly(ctx, [x - 5 - 16 + u * 16, y - 2 + u * 8, x - 5 - 16 + (u + 0.12) * 16, y - 2 + (u + 0.12) * 8, x - 5, y - 28], 'rgba(207,106,67,0.85)');
    }
    poly(ctx, [x - 5, y - 2 + 8, x - 1, y - 2 + 6, x - 5, y - 18], '#5a4434');
    logs(ctx, x + 12, y + 6);
    const f = 1 + Math.sin(t * 14) * 0.15;
    poly(ctx, [x + 10, y + 5, x + 18, y + 5, x + 14 + Math.sin(t * 9), y - 9 * f], '#ff8c2a');
    poly(ctx, [x + 12, y + 5, x + 16, y + 5, x + 14 + Math.sin(t * 11), y - 3 * f], '#ffe066');
    return;
  }
  if (stage === 1) {
    // megaron: hall with a two-column porch
    groundShadow(ctx, x, y, 0.7);
    box(ctx, x + 2, y - 1, 0.5, 16, PAL.plaster);
    leftRect(ctx, x + 2, y - 1, 0.5, 0.35, 0.65, 0, 10, PAL.woodDark);
    colonnade(ctx, x, y, 0.68, 16, 2, 'left');
    gable(ctx, x, y - 16, 0.68, 10, PAL.terracotta, PAL.marble);
    return;
  }
  if (stage === 2) {
    // agora with a stoa and a bronze statue
    groundShadow(ctx, x, y, 0.85);
    box(ctx, x + 3, y - 2, 0.6, 15, PAL.plasterWarm);
    colonnade(ctx, x, y, 0.8, 15, 5, 'left');
    gable(ctx, x, y - 15, 0.8, 9, PAL.terracotta, PAL.marble);
    statue(ctx, x + 18, y + 8);
    return;
  }
  // stage 3+: marble temple on a stepped base, painted frieze, tiled roof
  groundShadow(ctx, x, y, 1);
  box(ctx, x, y, 0.95, 3, PAL.marbleShade);
  box(ctx, x, y - 3, 0.88, 3, '#e8e2d6');
  const base = y - 6;
  box(ctx, x, base, 0.6, 24, PAL.plasterWarm);
  colonnade(ctx, x, base, 0.82, 24, 4);
  const top = base - 24;
  box(ctx, x, top, 0.86, 5, PAL.marble);
  leftRect(ctx, x, top, 0.86, 0, 1, 1.5, 3.5, PAL.aegean);
  rightRect(ctx, x, top, 0.86, 0, 1, 1.5, 3.5, PAL.terracottaDark);
  gable(ctx, x, top - 5, 0.86, 10, PAL.terracotta, PAL.marble);
  flag(ctx, x + 14, top - 14, 10, PAL.aegean, t);
}

export const CIVIC_ART: Partial<Record<BuildingId, BuildingArt>> = {
  hall: (ctx, x, y, t, o) => drawAgora(ctx, x, y, t, o.stage),
  house: drawHouse,
  storehouse: drawStorehouse,
  harbor: drawHarbor,
  scriptorium: drawScriptorium,
  school: drawSchool,
  academy: drawAcademy,
  lighthouse: drawLighthouse,
};
