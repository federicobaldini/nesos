// Art for the garden ornaments: flower beds, vine pergola, marble exedra, sundial, pebble mosaic and round tholos.
import type { BuildingArt } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, shade, poly, diamond, box, block, circle, disc, drum, groundShadow, line, type Ctx } from './primitives';
import { amphora, column, oliveTree } from './props';

/** Screen position of a point of the tile: `u` px toward the bottom right, `v` px toward the top right, as in `block`. */
const at = (x: number, y: number, u: number, v: number): [number, number] => [x + u + v, y + (u - v) / 2];

const PETALS = ['#d9586a', '#f0c84e', '#a45fb0', '#f4efe2'];

function drawFlowers(ctx: Ctx, x: number, y: number) {
  // four beds in stone borders around a crossing of paths, an urn in the middle
  diamond(ctx, x, y, 0.88, '#d9c79a');
  const beds: [number, number][] = [[-7, 7], [-7, -7], [7, 7], [7, -7]];
  beds.forEach(([u, v], i) => {
    if (i === 2) urn(ctx, x, y);
    const [bx, by] = at(x, y, u, v);
    block(ctx, bx, by, 5.2, 5.2, 1.6, PAL.limestone);
    block(ctx, bx, by - 1.6, 4.4, 4.4, 0, '#6f9a4a');
    for (let k = 0; k < 9; k++) {
      const [fx, fy] = at(bx, by - 2, ((k % 3) - 1) * 2.8, (Math.floor(k / 3) - 1) * -2.8);
      line(ctx, 0.7, '#4f7a38', [fx, fy, fx, fy - 2.6]);
      circle(ctx, fx, fy - 3.2, 1.35, PETALS[(i + (k % 2)) % PETALS.length]);
      circle(ctx, fx, fy - 3.2, 0.5, '#f6e3a0');
    }
  });
}

/** Marble urn with a small round bush. */
function urn(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 2.2, 1.4, 2, PAL.marbleShade);
  drum(ctx, x, y - 2, 1.6, 3.2, 4, PAL.marble);
  circle(ctx, x, y - 8.5, 3.4, '#4f8a42');
  circle(ctx, x - 0.9, y - 9.3, 2.2, '#6aa556');
}

function drawPergola(ctx: Ctx, x: number, y: number) {
  // posts of pine carrying beams, vines across the top and grapes hanging in the shade; a table below
  groundShadow(ctx, x, y, 0.85);
  diamond(ctx, x, y, 0.84, '#cdb98a');
  const h = 18;
  const post = (u: number, v: number) => {
    const [px, py] = at(x, y, u, v);
    line(ctx, 1.8, PAL.woodDark, [px, py, px, py - h]);
  };
  post(-11, 10);
  post(0, 10);
  post(11, 10);
  block(ctx, x, y, 5, 2, 4, PAL.wood);
  amphora(ctx, x + 1, y - 4, 0.45);
  post(-11, -10);
  post(0, -10);
  post(11, -10);
  for (const v of [10, -10]) line(ctx, 1.8, PAL.wood, [...at(x, y - h, -13, v), ...at(x, y - h, 13, v)]);
  for (let u = -12; u <= 12; u += 4) line(ctx, 1.3, shade(PAL.wood, 1.12), [...at(x, y - h - 1, u, -12), ...at(x, y - h - 1, u, 12)]);
  for (let i = 0; i < 34; i++) {
    // leaves scattered by two steps that never line up
    const [lx, ly] = at(x, y - h - 2, ((i * 7.3) % 24) - 12, ((i * 10.7) % 22) - 11);
    circle(ctx, lx, ly, 2.4, i % 3 ? '#5d9144' : '#7bb05a');
  }
  for (const [u, v] of [[-7, -11], [2, -11], [9, -11], [12, -3], [12, 6]]) {
    const [gx, gy] = at(x, y - h + 1.5, u, v);
    for (const [dx, dy] of [[-0.9, 0], [0.9, 0], [0, 1.5]]) circle(ctx, gx + dx, gy + dy, 1.1, '#7a4a86');
  }
}

function drawExedra(ctx: Ctx, x: number, y: number) {
  // a curved marble seat, open to the front, under an old olive tree
  groundShadow(ctx, x, y, 0.8);
  disc(ctx, x, y + 1, 22, '#d8c79c');
  disc(ctx, x, y, 20.8, PAL.limestone);
  oliveTree(ctx, x, y - 11, 0, 1.5);
  const arc = (r: number, lift: number, from: number, to: number, reverse = false) => ctx.ellipse(x, y - lift, r, r / 2, 0, from, to, reverse);
  const band = (r0: number, l0: number, r1: number, l1: number, fill: string) => {
    ctx.beginPath();
    arc(r0, l0, Math.PI, Math.PI * 2);
    arc(r1, l1, Math.PI * 2, Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  // back of the seat, its top edge, the seat and the front below it
  band(17.5, 10, 17.5, 4, shade(PAL.marbleShade, 0.9));
  band(19.5, 10, 17.5, 10, shade(PAL.marble, 1.04));
  band(17.5, 4, 13, 4, PAL.marble);
  band(13, 4, 13, 0, shade(PAL.marbleShade, 0.8));
  for (const side of [-1, 1]) {
    const inner = x + side * 13;
    const outer = x + side * 19.5;
    poly(ctx, [inner, y, outer, y, outer, y - 10, x + side * 17.5, y - 10, x + side * 17.5, y - 4, inner, y - 4], shade(PAL.marble, side < 0 ? 0.94 : 0.8));
  }
}

function drawSundial(ctx: Ctx, x: number, y: number) {
  // a marble dial hollowed like a shell on a fluted pillar, the hours cut in it, a bronze pointer
  groundShadow(ctx, x, y, 0.55);
  drum(ctx, x, y + 1, 16, 16, 1.5, PAL.limestone);
  drum(ctx, x, y - 0.5, 11.5, 11.5, 1.5, PAL.marbleShade);
  column(ctx, x, y - 2, 13, 2.8);
  block(ctx, x, y - 15, 5, 4, 8, PAL.marble);
  // the hollow, on the face toward the front left
  ctx.save();
  ctx.transform(1, 0.5, 0, 1, x - 4, y - 17);
  ctx.beginPath();
  ctx.arc(0, -3.6, 3.9, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = shade(PAL.marbleShade, 0.8);
  ctx.fill();
  for (let i = 1; i < 6; i++) {
    const a = (i * Math.PI) / 6;
    line(ctx, 0.45, '#8a7d69', [0, -3.6, Math.cos(a) * 3.7, -3.6 + Math.sin(a) * 3.7]);
  }
  line(ctx, 1, '#b07f3e', [0, -3.6, 1.2, -0.8]);
  ctx.restore();
}

function drawMosaic(ctx: Ctx, x: number, y: number) {
  // a court of sea pebbles: wave border, and a dolphin over the waves
  diamond(ctx, x, y + 1.5, 0.92, shade(PAL.limestone, 0.75));
  diamond(ctx, x, y, 0.92, PAL.limestone);
  diamond(ctx, x, y, 0.82, PAL.blackFigure);
  diamond(ctx, x, y, 0.78, PAL.marble);
  for (const side of [-1, 1])
    for (let i = -5; i <= 5; i++) {
      circle(ctx, ...at(x, y, i * 2.1, side * 11), 0.95, PAL.terracotta);
      circle(ctx, ...at(x, y, side * 11, i * 2.1), 0.95, PAL.terracotta);
    }
  diamond(ctx, x, y, 0.6, PAL.blackFigure);
  diamond(ctx, x, y, 0.57, '#4f8fb8');
  // drawn flat on the ground: the tile's own axes squash it into place
  ctx.save();
  ctx.transform(1, 0.5, 1, -0.5, x, y);
  ctx.strokeStyle = '#d7ebf2';
  ctx.lineWidth = 0.8;
  for (const row of [-6.6, -4.4]) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) ctx.arc(-6 + i * 4, row, 2, Math.PI, 0, true);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-7.5, -0.5);
  ctx.quadraticCurveTo(-1, 9, 7, 0.5);
  ctx.quadraticCurveTo(1, 4, -5, -1.5);
  ctx.closePath();
  ctx.fillStyle = PAL.marble;
  ctx.fill();
  poly(ctx, [-1.5, 4.4, 1.6, 4.2, -1.2, 7.4], PAL.marble);
  poly(ctx, [-5.6, -0.4, -9, 0.6, -7.2, -3.8], PAL.marble);
  circle(ctx, 4.4, 2.2, 0.55, PAL.blackFigure);
  ctx.restore();
}

function drawTholos(ctx: Ctx, x: number, y: number) {
  // a ring of columns on three steps under a cone of tiles, a bronze bowl inside
  groundShadow(ctx, x, y, 0.85);
  drum(ctx, x, y + 1, 22, 22, 2, PAL.limestone);
  drum(ctx, x, y - 1, 19.5, 19.5, 2, PAL.marbleShade);
  drum(ctx, x, y - 3, 17, 17, 2, PAL.marble);
  const floor = y - 5;
  const h = 19;
  const ring = Array.from({ length: 8 }, (_, i) => ((i + 0.5) * Math.PI) / 4).sort((a, b) => Math.sin(a) - Math.sin(b));
  const stand = (a: number) => column(ctx, x + Math.cos(a) * 14, floor + Math.sin(a) * 7, h, 1.6);
  ring.filter((a) => Math.sin(a) < 0).forEach(stand);
  drum(ctx, x, floor, 2, 1.4, 5, PAL.marbleShade);
  drum(ctx, x, floor - 5, 1.6, 4, 2.4, '#b07f3e');
  ring.filter((a) => Math.sin(a) >= 0).forEach(stand);
  drum(ctx, x, floor - h, 16.5, 16.5, 3, PAL.marble);
  cone(ctx, x, floor - h - 3, 18, 12, PAL.terracotta);
  circle(ctx, x, floor - h - 16, 1.8, '#d0a05a');
}

/** Round pointed roof on (x, y), its tiles running down from the top. */
function cone(ctx: Ctx, x: number, y: number, r: number, h: number, color: string) {
  // the far side shows a little above the edge
  disc(ctx, x, y, r, shade(color, 1.1));
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.ellipse(x, y, r, r / 2, 0, Math.PI, 0, true);
  ctx.lineTo(x, y - h);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  const edge = Math.PI * 0.42;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(edge) * r, y + (Math.sin(edge) * r) / 2);
  ctx.ellipse(x, y, r, r / 2, 0, edge, 0, true);
  ctx.lineTo(x, y - h);
  ctx.closePath();
  ctx.fillStyle = shade(color, 0.76);
  ctx.fill();
  for (let i = 1; i < 8; i++) {
    const a = (i * Math.PI) / 8;
    line(ctx, 0.7, shade(color, 0.66), [x, y - h, x + Math.cos(a) * r, y + (Math.sin(a) * r) / 2]);
  }
}

export const GARDEN_ART: Partial<Record<BuildingId, BuildingArt>> = {
  flowers: drawFlowers,
  pergola: drawPergola,
  exedra: drawExedra,
  sundial: drawSundial,
  mosaic: drawMosaic,
  tholos: drawTholos,
};
