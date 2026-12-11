// Art for homes, the Agora and civic buildings: houses, storehouse, harbor, learning, the barracks, the beacon tower and the sanctuary.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import { drawPerson } from './people';
import { STAGES, type AgoraLook, type BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, pyramid, gable, leftRect, rightRect, hipRoof, shedRoof, wall, door, circle, groundShadow, flag, smoke, type Ctx } from './primitives';
import { logs, sack, amphora, ship, column, colonnade, statue, oliveTree, fire } from './props';

/** House looks: each cottage picks one from its variant, with a warm or white wall on top. */
const HOUSE_FORMS = 5;

function drawHouse(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // courtyard house: low walled yard in front, living rooms at the back
  const wc = o.variant % 2 ? PAL.plaster : PAL.plasterWarm;
  const form = o.variant % HOUSE_FORMS;
  groundShadow(ctx, x, y, 0.72);
  wall(ctx, x, y, 0.68, 6, wc);
  diamond(ctx, x, y - 6, 0.58, '#dcc79c');
  rightRect(ctx, x, y, 0.68, 0.5, 0.68, 0, 6, '#cdb58a');
  const hx = x + 4;
  const hy = y - 6;
  if (form === 1) {
    // portico on wooden posts in front of the rooms
    for (const u of [0.15, 0.85]) column(ctx, hx - 15 + u * 13 - 1, hy + u * 6.5 + 7, 12, 1.4);
  }
  const h = form === 3 ? 24 : 14;
  wall(ctx, hx, hy, 0.42, h, wc);
  door(ctx, hx, hy, 0.42, 0.62);
  leftRect(ctx, hx, hy, 0.42, 0.22, 0.32, 9, 12, '#3b3430');
  rightRect(ctx, hx, hy, 0.42, 0.45, 0.55, 9, 12, '#3b3430');
  houseTop(ctx, hx, hy - h, form, wc);
  amphora(ctx, x - 11, y + 2, 0.75);
  if (o.variant % 2) oliveTree(ctx, x - 3, y + 6, 0, 0.45);
  if (form === 4) houseStair(ctx, hx, hy);
}

/** Upper storey or roof of a house, sitting on the wall top at (x, y). */
function houseTop(ctx: Ctx, x: number, y: number, form: number, wc: string) {
  if (form === 2) {
    // flat roof terrace with a vine pergola
    box(ctx, x, y, 0.42, 2, wc);
    ctx.strokeStyle = PAL.wood;
    ctx.lineWidth = 1.4;
    for (const dx of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y - 2 + Math.abs(dx) / 4);
      ctx.lineTo(x + dx, y - 11 + Math.abs(dx) / 4);
      ctx.stroke();
    }
    poly(ctx, [x - 9, y - 11, x, y - 15, x + 9, y - 11, x, y - 7], 'rgba(110,145,65,0.9)');
    return;
  }
  if (form === 3) {
    // tower house: an upper floor with its own small window and a wooden balcony
    leftRect(ctx, x, y + 10, 0.42, 0.4, 0.5, -1, 3, '#3b3430');
    ctx.fillStyle = PAL.wood;
    ctx.fillRect(x - 13, y + 7, 8, 1.5);
    hipRoof(ctx, x, y, 0.42, 6);
    return;
  }
  if (form === 4) {
    gable(ctx, x, y, 0.42, 7, PAL.terracotta, wc);
    return;
  }
  hipRoof(ctx, x, y, form === 1 ? 0.52 : 0.42, 6);
}

/** Outside stone stair up the right wall to the roof, with a dovecote box on top. */
function houseStair(ctx: Ctx, x: number, y: number) {
  for (let i = 0; i < 4; i++) box(ctx, x + 12 - i * 2, y + 1 - i * 3.5 + i, 0.07, 3.5 * (i + 1), PAL.limestone);
  box(ctx, x - 2, y - 21, 0.1, 5, PAL.plaster);
  leftRect(ctx, x - 2, y - 21, 0.1, 0.3, 0.7, 2, 3.5, '#3b3430');
}

function drawStorehouse(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // long barn under a ridged roof with a wide door, sacks and amphorae waiting outside
  groundShadow(ctx, x, y, 0.75);
  wall(ctx, x - 2, y - 3, 0.6, 12, PAL.plasterWarm);
  leftRect(ctx, x - 2, y - 3, 0.6, 0.32, 0.68, 0, 10, shade(PAL.limestone, 0.95));
  leftRect(ctx, x - 2, y - 3, 0.6, 0.35, 0.65, 0, 9, PAL.woodDark);
  leftRect(ctx, x - 2, y - 3, 0.6, 0.495, 0.505, 0, 9, PAL.wood);
  gable(ctx, x - 2, y - 15, 0.6, 11, PAL.terracotta, PAL.plasterWarm);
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
  // small marble library: stepped base, scroll racks behind a portico, painted frieze and a pediment
  groundShadow(ctx, x, y, 0.72);
  box(ctx, x, y + 1, 0.7, 3, PAL.marbleShade);
  const base = y - 2;
  box(ctx, x + 2, base, 0.46, 15, PAL.marble);
  rightRect(ctx, x + 2, base, 0.46, 0.3, 0.42, 8, 12, '#3b3430');
  rightRect(ctx, x + 2, base, 0.46, 0.6, 0.72, 8, 12, '#3b3430');
  leftRect(ctx, x + 2, base, 0.46, 0.15, 0.85, 1, 11, PAL.woodDark);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const u = 0.24 + i * 0.17;
      circle(ctx, x + 2 - HW * 0.46 + u * HW * 0.46, base + u * HH * 0.46 - 3 - j * 3, 1.2, '#f1e2b8');
    }
  colonnade(ctx, x, base, 0.64, 15, 3, 'left');
  pedimentRoof(ctx, x, base - 15, 0.66, 9);
  amphora(ctx, x + 18, y + 7, 0.65);
}

/** Marble entablature with a painted frieze under a terracotta gable: the temple roof of civic buildings. */
function pedimentRoof(ctx: Ctx, x: number, y: number, k: number, rh: number) {
  box(ctx, x, y, k, 4, PAL.marble);
  leftRect(ctx, x, y, k, 0, 1, 1, 3, PAL.aegean);
  rightRect(ctx, x, y, k, 0, 1, 1, 3, PAL.terracottaDark);
  gable(ctx, x, y - 4, k, rh, PAL.terracotta, PAL.marble);
}

function drawSchool(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // open stoa: a long lean-to portico on columns where a teacher reads to pupils seated on benches
  groundShadow(ctx, x, y, 0.8);
  diamond(ctx, x, y + 1, 0.8, PAL.limestone);
  diamond(ctx, x, y, 0.66, 'rgba(80,55,30,0.22)');
  box(ctx, x + 7, y - 8, 0.4, 18, '#c9b38e');
  colonnade(ctx, x, y, 0.66, 15, 4, 'left');
  shedRoof(ctx, x, y - 16, 0.7, 9, PAL.terracotta);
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
  // round marble tholos in an olive grove, with a philosopher's statue
  groundShadow(ctx, x, y, 0.95);
  tholos(ctx, x + 3, y - 2, 17, 17);
  oliveTree(ctx, x - 20, y + 6, o.working ? t : 0, 0.7);
  oliveTree(ctx, x - 9, y + 12, o.working ? t : 0, 0.6);
  statue(ctx, x + 18, y + 11);
}

/** Round temple: stepped base, a ring of columns around the cella, a conical tiled roof. */
function tholos(ctx: Ctx, x: number, y: number, r: number, h: number) {
  ellipse(ctx, x, y + 2, r + 4, PAL.marbleShade);
  ellipse(ctx, x, y, r + 2, PAL.marble);
  const cr = r * 0.66;
  ctx.fillStyle = PAL.plasterWarm;
  ctx.fillRect(x - cr, y - h, cr * 2, h);
  ctx.fillStyle = shade(PAL.plasterWarm, 0.8);
  ctx.fillRect(x + cr * 0.3, y - h, cr * 0.7, h);
  const angles = [0.15, 0.32, 0.5, 0.68, 0.85].map((u) => u * Math.PI);
  angles.sort((a, b) => Math.sin(a) - Math.sin(b));
  for (const a of angles) column(ctx, x - Math.cos(a) * r, y + Math.sin(a) * r * 0.5, h);
  const top = y - h - 1.5;
  ctx.fillStyle = PAL.marble;
  ctx.fillRect(x - r - 1, top - 3, r * 2 + 2, 3);
  ellipse(ctx, x, top, r + 1, PAL.marbleShade);
  ctx.fillStyle = PAL.aegean;
  ctx.fillRect(x - r - 1, top - 2, r * 2 + 2, 1);
  const rh = r * 0.8;
  poly(ctx, [x - r - 3, top - 3, x, top - 3 - rh, x + r + 3, top - 3], PAL.terracotta);
  poly(ctx, [x + r * 0.15, top - 3, x, top - 3 - rh, x + r + 3, top - 3], shade(PAL.terracotta, 0.74));
  circle(ctx, x, top - 3 - rh, 1.6, shade(PAL.terracotta, 0.8));
}

/** Flat isometric disc of radius r. */
function ellipse(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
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

function drawAgora(ctx: Ctx, x: number, y: number, t: number, look: AgoraLook) {
  if (look === 'camp') {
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
  if (look === 'megaron') {
    // megaron: hall with a two-column porch
    groundShadow(ctx, x, y, 0.7);
    box(ctx, x + 2, y - 1, 0.5, 16, PAL.plaster);
    leftRect(ctx, x + 2, y - 1, 0.5, 0.35, 0.65, 0, 10, PAL.woodDark);
    colonnade(ctx, x, y, 0.68, 16, 2, 'left');
    gable(ctx, x, y - 16, 0.68, 10, PAL.terracotta, PAL.marble);
    return;
  }
  if (look === 'stoa') {
    // agora with a stoa and a bronze statue
    groundShadow(ctx, x, y, 0.85);
    box(ctx, x + 3, y - 2, 0.6, 15, PAL.plasterWarm);
    colonnade(ctx, x, y, 0.8, 15, 5, 'left');
    gable(ctx, x, y - 15, 0.8, 9, PAL.terracotta, PAL.marble);
    statue(ctx, x + 18, y + 8);
    return;
  }
  // marble temple on a stepped base, painted frieze, tiled roof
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

function drawBarracks(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // a long barrack block with a shield rack, and a beaten-earth yard where the hoplites on duty drill (drawn as crew)
  groundShadow(ctx, x, y, 0.85);
  diamond(ctx, x, y + 1, 0.85, '#cdb48a');
  wall(ctx, x + 8, y - 7, 0.5, 13, PAL.plasterWarm);
  door(ctx, x + 8, y - 7, 0.5, 0.5);
  gable(ctx, x + 8, y - 20, 0.5, 9, PAL.terracotta, PAL.plasterWarm);
  for (let i = 0; i < 3; i++) circle(ctx, x - 1 + i * 4, y - 5 + i * 2, 2.4, i % 2 ? '#b77a32' : '#c98b3c');
  flag(ctx, x + 22, y + 4, 26, '#9e2f2a', o.working ? t : 0);
}

const OAK = '#5d7f3a';

/** Sacred oak: a gnarled trunk under a broad, lumpy crown. */
function oak(ctx: Ctx, x: number, y: number) {
  poly(ctx, [x - 2.5, y, x + 2.5, y, x + 1.5, y - 14, x - 1.5, y - 14], PAL.woodDark);
  const blobs: [number, number, number, number][] = [
    [-8, -18, 7, 0.85],
    [7, -19, 7, 0.9],
    [0, -25, 9, 1],
    [-4, -30, 6, 1.12],
    [5, -29, 6, 1.18],
  ];
  for (const [dx, dy, r, f] of blobs) circle(ctx, x + dx, y + dy, r, shade(OAK, f));
}

function drawSanctuary(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // a stepped marble platform, the sacred oak, a gateway of two columns and an altar that smokes while the priestess tends it
  groundShadow(ctx, x, y, 0.85);
  box(ctx, x, y, 0.84, 2.5, PAL.limestone);
  box(ctx, x, y - 2.5, 0.7, 2.5, PAL.marble);
  const top = y - 5;
  oak(ctx, x - 7, top - 4);
  column(ctx, x + 6, top - 2, 17);
  column(ctx, x + 16, top + 3, 17);
  poly(ctx, [x + 3, top - 19, x + 19, top - 14, x + 19, top - 11, x + 3, top - 16], PAL.marble);
  amphora(ctx, x - 12, top + 6, 0.5);
  box(ctx, x + 1, top + 7, 0.16, 6, PAL.marble);
  if (!o.working) return;
  fire(ctx, x + 1, top + 1, t, 0.3);
  smoke(ctx, x + 1, top - 6, t);
}

export const CIVIC_ART: Partial<Record<BuildingId, BuildingArt>> = {
  hall: (ctx, x, y, t, o) => drawAgora(ctx, x, y, t, STAGES[o.stage].agora),
  house: drawHouse,
  storehouse: drawStorehouse,
  harbor: drawHarbor,
  scriptorium: drawScriptorium,
  school: drawSchool,
  academy: drawAcademy,
  lighthouse: drawLighthouse,
  barracks: drawBarracks,
  sanctuary: drawSanctuary,
};
