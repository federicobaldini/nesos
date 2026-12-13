// Art for homes, the Agora and civic buildings: houses, learning, the beacon tower and the sanctuary.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import { drawPerson } from './people';
import { STAGES, type AgoraLook, type BuildingId } from '../../game/defs';
import { HW, HH, PAL, shade, poly, diamond, box, block, pyramid, gable, leftRect, rightRect, hipRoof, shedRoof, wall, door, circle, groundShadow, flag, smoke, line, drum, type Ctx } from './primitives';
import { logs, amphora, column, colonnade, pediment, statue, oliveTree, fire } from './props';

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

/** Stoa: columns along the front-left edge under a lean-to roof, closed at the back and on the right. */
function stoa(ctx: Ctx, x: number, y: number, k: number, h: number, rise: number) {
  const hw = HW * k;
  const hh = HH * k;
  box(ctx, x, y, k + 0.06, 2, PAL.limestone);
  const fy = y - 2;
  poly(ctx, [x - hw, fy, x, fy - hh, x + hw, fy, x, fy + hh], shade(PAL.limestone, 0.8));
  poly(ctx, [x, fy - hh, x + hw, fy, x + hw, fy - h, x, fy - hh - h], shade(PAL.plasterWarm, 0.8));
  poly(ctx, [x, fy + hh, x + hw, fy, x + hw, fy - h - rise, x, fy + hh - h], shade(PAL.plasterWarm, 0.72));
  rightRect(ctx, x, fy, k, 0, 1, 0, 3, shade(PAL.limestone, 0.66));
  colonnade(ctx, x, fy, k, h - 1, 4, 'left');
  shedRoof(ctx, x, fy - h, k + 0.05, rise, PAL.terracotta);
}

/** Lyre hung on a right-hand wall. */
function lyre(ctx: Ctx, x: number, y: number) {
  line(ctx, 1.2, PAL.ochre, [x - 1.6, y, x - 3, y - 3, x - 2.4, y - 7]);
  line(ctx, 1.2, PAL.ochre, [x + 1.6, y - 1.4, x + 3, y - 5, x + 2.4, y - 9.4]);
  line(ctx, 1, PAL.ochre, [x - 3.2, y - 5.8, x + 3.2, y - 9]);
  line(ctx, 0.5, '#f0e2c0', [x - 0.6, y, x - 0.6, y - 7]);
  line(ctx, 0.5, '#f0e2c0', [x + 0.8, y - 0.6, x + 0.8, y - 7.7]);
  circle(ctx, x, y - 0.4, 2.2, '#7a4f2c');
}

/** Basket of papyrus scrolls. */
function scrollBasket(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 2.8, 3.2, 4.5, '#a9793f');
  for (const [dx, dy] of [[-1.4, -0.4], [1.3, -0.6], [0, 0.6]]) {
    line(ctx, 1.6, '#f1e6cc', [x + dx, y - 4 + dy, x + dx * 1.5, y - 9 + dy]);
    circle(ctx, x + dx * 1.5, y - 9 + dy, 0.8, '#c9b48a');
  }
}

function drawSchool(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // stoa opening on a paved court, where the teachers (drawn as its workers) read to pupils by the bench; a lyre on the wall for the music lessons
  groundShadow(ctx, x, y, 0.85);
  box(ctx, x, y + 1, 0.85, 1.5, PAL.limestone);
  stoa(ctx, x + 6, y - 7, 0.54, 14, 8);
  lyre(ctx, x + 12, y - 9);
  oliveTree(ctx, x + 18, y + 4, o.working ? t : 0, 0.9);
  const clock = o.working ? t : 0;
  // bench along the court's edge, the pupils before it
  box(ctx, x - 17, y + 1.5, 0.06, 2.5, PAL.marbleShade);
  box(ctx, x - 7, y + 6.5, 0.06, 2.5, PAL.marbleShade);
  poly(ctx, [x - 20, y - 2, x - 17, y - 3.5, x - 4, y + 3, x - 7, y + 4.5], PAL.marble);
  poly(ctx, [x - 20, y - 2, x - 7, y + 4.5, x - 7, y + 6, x - 20, y - 0.5], PAL.marbleShade);
  drawPerson(ctx, x - 15, y + 3.5, clock, 2, 'idle');
  drawPerson(ctx, x - 8, y + 7, clock, 3, 'idle');
  scrollBasket(ctx, x + 10, y + 8.5);
}

function drawAcademy(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // round marble tholos on a paved court among olive trees, where the philosophers debate (drawn as its workers)
  const clock = o.working ? t : 0;
  groundShadow(ctx, x, y, 0.92);
  box(ctx, x, y + 1, 0.92, 1.5, PAL.limestone);
  tholos(ctx, x, y - 4, 14.5, 17);
  oliveTree(ctx, x - 21, y + 2.5, clock, 0.8);
  oliveTree(ctx, x + 21, y + 2.5, clock, 0.8);
}

/** Round temple: stepped base, a ring of columns around the cella, a frieze and a conical tiled roof. */
function tholos(ctx: Ctx, x: number, y: number, r: number, h: number) {
  drum(ctx, x, y, r + 4, r + 4, 2, PAL.marbleShade);
  drum(ctx, x, y - 2, r + 2, r + 2, 2, PAL.marble);
  const fy = y - 4;
  drum(ctx, x, fy, r * 0.66, r * 0.66, h, PAL.plasterWarm);
  ctx.fillStyle = PAL.woodDark;
  ctx.fillRect(x - 2.6, fy + r * 0.33 - 11.5, 5.2, 11.5);
  const spots = [0, 0.17, 0.35, 0.65, 0.83, 1].map((u) => u * Math.PI).sort((a, b) => Math.sin(a) - Math.sin(b));
  for (const a of spots) column(ctx, x - Math.cos(a) * r, fy + Math.sin(a) * r * 0.5, h, 1.7);
  const top = fy - h - 1;
  drum(ctx, x, top, r + 2, r + 2, 2, PAL.marble);
  drum(ctx, x, top - 2, r + 1.6, r + 1.6, 2, PAL.aegean);
  drum(ctx, x, top - 4, r + 2.4, r + 2.4, 1.2, PAL.marble);
  coneRoof(ctx, x, top - 5.2, r + 3.5, r * 0.75);
}

/** Conical roof of terracotta tiles, its eaves a circle of radius r around (x, y). */
function coneRoof(ctx: Ctx, x: number, y: number, r: number, rise: number) {
  const side = (from: number, to: number, light: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y - rise);
    ctx.ellipse(x, y, r, r * 0.5, 0, from, to);
    ctx.closePath();
    ctx.fillStyle = shade(PAL.terracotta, light);
    ctx.fill();
  };
  // the cone's outline leaves the eaves a little behind their widest points
  const behind = Math.asin(Math.min(1, (r * 0.5) / rise));
  side(Math.PI * 0.45, Math.PI + behind, 1);
  side(-behind, Math.PI * 0.45, 0.74);
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    const ex = x + Math.cos(a) * r;
    const ey = y + Math.sin(a) * r * 0.5;
    if (i % 10) line(ctx, 0.8, shade(PAL.terracotta, i < 5 ? 0.62 : 0.84), [ex, ey, x, y - rise]);
    circle(ctx, ex, ey, 0.7, i < 5 ? '#cfa983' : '#f0d3ad');
  }
  circle(ctx, x, y - rise - 0.5, 1.7, shade(PAL.terracotta, 0.8));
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

/** Marble temple facing front-left: a stepped base, columns before the cella and along its side, a painted pediment. */
function temple(ctx: Ctx, x: number, y: number) {
  const a = 12;
  const b = 9;
  const h = 15;
  block(ctx, x, y, a + 2, b + 2, 2, PAL.marbleShade);
  block(ctx, x, y - 2, a + 1, b + 1, 2, PAL.marble);
  const fy = y - 4;
  block(ctx, x, fy, a - 4, b - 3, h, PAL.plasterWarm);
  // the cella's door, between the two middle columns
  const dx = x - (b - 3);
  const dy = fy + (b - 3) / 2;
  poly(ctx, [dx - 2.6, dy - 1.3, dx + 2.6, dy + 1.3, dx + 2.6, dy - 9.7, dx - 2.6, dy - 12.3], PAL.woodDark);
  // columns from the back: down the right side, then along the front
  for (const v of [0.9, 0.3, -0.3]) column(ctx, x + a - 1 + v * b, fy + (a - 1) / 2 - (v * b) / 2, h, 1.6);
  for (const u of [-1, -0.34, 0.34, 1]) column(ctx, x + u * (a - 1) - (b - 1), fy + (u * (a - 1)) / 2 + (b - 1) / 2, h, 1.6);
  const top = fy - h - 1;
  block(ctx, x, top, a + 0.5, b + 0.5, 1.6, PAL.marble);
  block(ctx, x, top - 1.6, a + 0.2, b + 0.2, 2, PAL.aegean);
  block(ctx, x, top - 3.6, a + 1, b + 1, 1.2, PAL.marble);
  pediment(ctx, x, top - 4.8, a + 1, b + 1, 9);
  // the sun of the gods, in gold, on the tympanum
  circle(ctx, x - b - 1, top - 4.8 + (b + 1) / 2 - 3.4, 1.7, '#e8b84a');
}

function drawSanctuary(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // temple of the gods on a paved court, its altar burning in front while the priestess tends it
  groundShadow(ctx, x, y, 0.92);
  box(ctx, x, y + 1, 0.92, 1.5, PAL.limestone);
  temple(ctx, x + 4, y - 3.5);
  const ax = x - 9;
  const ay = y + 6;
  box(ctx, ax, ay, 0.15, 1.5, PAL.marbleShade);
  box(ctx, ax, ay - 1.5, 0.11, 4.5, PAL.marble);
  box(ctx, ax, ay - 6, 0.14, 1.2, PAL.marble);
  amphora(ctx, x + 1, y + 12, 0.55);
  if (!o.working) return;
  fire(ctx, ax, ay - 7, t, 0.3);
  smoke(ctx, ax, ay - 13, t);
}

export const CIVIC_ART: Partial<Record<BuildingId, BuildingArt>> = {
  hall: (ctx, x, y, t, o) => drawAgora(ctx, x, y, t, STAGES[o.stage].agora),
  house: drawHouse,
  scriptorium: drawScriptorium,
  school: drawSchool,
  academy: drawAcademy,
  lighthouse: drawLighthouse,
  sanctuary: drawSanctuary,
};
