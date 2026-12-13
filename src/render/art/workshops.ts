// Art for production buildings: farms, the fishery and the workshops.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, at, shade, poly, diamond, box, block, dome, gable, openShed, wall, leftRect, circle, groundShadow, smoke, line, drum, disc, type Ctx } from './primitives';
import { amphora, ship, oliveTree, planks, portico } from './props';

/** Inside of a chimney or flue, seen from above. */
const FLUE_DARK = '#33261f';

/** The barley field: rows running towards the bottom left and tufts in each; the nearest row is cut short by the harvest. */
const FIELD = { rows: 4, tufts: 4, gap: 7, standing: 2 };
/** A tuft's ears, back ones first: how far from its foot, how high, and their light. */
const EARS = [[-3, -7.4, 0.84], [3, -7.8, 0.84], [0, -9.6, 1]];

/** Tuft of ripe barley: three stalks opening from one foot, a plump ear on each. */
function barleyTuft(ctx: Ctx, x: number, y: number, sway: number) {
  for (const [dx, dy] of EARS) line(ctx, 1.2, shade(PAL.barley, 0.72), [x, y, x + dx + sway, y + dy]);
  for (const [dx, dy, light] of EARS) {
    ctx.beginPath();
    ctx.ellipse(x + dx + sway, y + dy - 0.8, 1.7, 3, dx * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = shade(PAL.barley, light);
    ctx.fill();
  }
}

/** Sheaf of cut barley standing on its straw, tied round the middle. */
function sheaf(ctx: Ctx, x: number, y: number) {
  poly(ctx, [x - 3.6, y, x + 3.6, y, x + 1.6, y - 6, x + 4.2, y - 11, x - 4.2, y - 11, x - 1.6, y - 6], shade(PAL.barley, 0.82));
  for (const [dx, dy] of [[-3.4, -10.8], [3.4, -10.8], [-1.2, -12.2], [1.4, -12]]) circle(ctx, x + dx, y + dy, 1.8, PAL.barley);
  line(ctx, 1.5, '#a5743a', [x - 2, y - 6, x + 2, y - 6]);
}

function drawGarden(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // field of ripe barley in rows, the first sheaves standing where it has been cut
  diamond(ctx, x, y + 1, 0.92, '#8a5a34');
  diamond(ctx, x, y, 0.88, '#b08a4a');
  const { rows, tufts, gap, standing } = FIELD;
  for (let i = 0; i < rows; i++) {
    const count = i < rows - 1 ? tufts : standing;
    // from the far end of the row to the near one
    for (let j = 0; j < count; j++) {
      const sway = o.working ? Math.sin(t * 1.5 + i + j * 0.6) * 0.8 : 0;
      barleyTuft(ctx, ...at(x, y + 0.5, (i - (rows - 1) / 2) * gap, ((tufts - 1) / 2 - j) * gap), sway);
    }
  }
  sheaf(ctx, ...at(x, y, 10.5, -2.5));
  sheaf(ctx, ...at(x, y, 10.5, -10.5));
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

function drawOlivegrove(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // four olive trees on dry, pale earth
  diamond(ctx, x, y, 0.9, '#b9a36f');
  for (const [dx, dy] of [[0, -5], [-15, 2.5], [15, 2.5], [0, 10]]) oliveTree(ctx, x + dx, y + dy, o.working ? t : 0, 1.1);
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
  sawingTrestle(ctx, x - 7, y + 8, o.working ? Math.sin(t * 7) * 2.5 : 0);
}

/** Round clay flue on the crown of a dome: (x, y) is the centre of its foot. */
function clayVent(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 3.6, 3.6, 6, PAL.ochre);
  drum(ctx, x, y - 6, 4.5, 4.5, 1.8, '#b98350');
  disc(ctx, x, y - 7.8, 2.9, FLUE_DARK);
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

/** Bed of papyrus by the water: tall stems under round green tufts. */
function papyrusBed(ctx: Ctx, x: number, y: number, wind: number) {
  diamond(ctx, x, y, 0.46, '#8a7a4e');
  diamond(ctx, x, y, 0.41, '#7db0b8');
  for (let i = 0; i < 12; i++) {
    const [rx, ry] = at(x, y, -4.2 + Math.floor(i / 4) * 4.2, 4.8 - (i % 4) * 3.2);
    const h = 13 + ((i * 5) % 4);
    const sway = wind && Math.sin(wind + i) * 0.8;
    line(ctx, 1.1, i % 2 ? '#5f8f4a' : '#6f9e55', [rx, ry, rx + sway, ry - h]);
    // the umbel: fine rays opening from the tip
    for (const [dx, dy] of [[-3, -0.6], [-1.8, -2.8], [0, -3.7], [1.8, -2.8], [3, -0.6]]) line(ctx, 1, dx < 0 ? '#93bd6f' : '#74a055', [rx + sway, ry - h + 0.5, rx + sway + dx, ry - h + dy]);
  }
}

/** Bench where strips of papyrus are laid crosswise and pressed, a pile of cut stems and one of sheets on it. */
function paperBench(ctx: Ctx, x: number, y: number) {
  for (const u of [-6, 6]) block(ctx, ...at(x, y, u, 0), 0.8, 2.6, 4, PAL.woodDark);
  block(ctx, x, y - 4, 7.5, 3.4, 1.4, PAL.wood);
  block(ctx, ...at(x, y - 5.4, 3.4, 0), 2.8, 2.3, 2, '#f4e7c0');
  for (const v of [-1.6, 0, 1.6]) line(ctx, 1.1, v ? '#7aa65a' : '#93bd6f', [...at(x, y - 6, -6.5, v), ...at(x, y - 6, -1, v)]);
}

function drawPapermaker(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // papyrus growing in its pool, a bench under the thatch to press the strips, sheets drying in the sun
  groundShadow(ctx, x, y, 0.85);
  diamond(ctx, x, y, 0.86, '#d3bf93');
  const [sx, sy] = at(x, y, -5, 5.5);
  diamond(ctx, sx, sy, 0.46, '#bfa878');
  paperBench(ctx, sx, sy);
  openShed(ctx, sx, sy, 0.46, 16, 4, PAL.thatch);
  papyrusBed(ctx, ...at(x, y, 7.5, 5), o.working ? t * 1.6 : 0);
  dryingRack(ctx, x - 23, y);
  dryingRack(ctx, x - 10, y + 3);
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

export const WORK_ART: Partial<Record<BuildingId, BuildingArt>> = {
  garden: drawGarden,
  fishery: drawFishery,
  olivegrove: drawOlivegrove,
  sawmill: drawSawmill,
  kiln: drawKiln,
  papermaker: drawPapermaker,
};
