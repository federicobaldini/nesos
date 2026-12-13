// Art for the Agora as the town grows: the settlers' camp, the megaron, the stoas around a paved square and their two-storey marble heirs.
import type { AgoraLook } from '../../game/defs';
import { PAL, at, shade, poly, block, box, circle, diamond, drum, flag, groundShadow, line, panelLeft, panelRight, type Ctx } from './primitives';
import { amphora, column, logs, pediment, sack } from './props';

const LINEN = '#f3ead8';

export function drawAgora(ctx: Ctx, x: number, y: number, t: number, look: AgoraLook) {
  if (look === 'camp') drawCamp(ctx, x, y, t);
  else if (look === 'megaron') drawMegaron(ctx, x, y);
  else drawSquare(ctx, x, y, t, look === 'greatStoa');
}

function drawCamp(ctx: Ctx, x: number, y: number, t: number) {
  // the settlers' shelter of striped sailcloth, their stores beside it and a fire before its open end
  groundShadow(ctx, x - 5, y - 2, 0.66);
  shelter(ctx, x - 7, y - 4);
  box(ctx, x - 14, y + 5, 0.11, 4, PAL.wood);
  amphora(ctx, x - 7, y + 10, 0.7);
  logs(ctx, x + 12, y + 6);
  const f = 1 + Math.sin(t * 14) * 0.15;
  poly(ctx, [x + 10, y + 5, x + 18, y + 5, x + 14 + Math.sin(t * 9), y - 9 * f], '#ff8c2a');
  poly(ctx, [x + 12, y + 5, x + 16, y + 5, x + 14 + Math.sin(t * 11), y - 3 * f], '#ffe066');
}

/** Sailcloth thrown over a ridge pole, open towards the bottom right. */
function shelter(ctx: Ctx, x: number, y: number) {
  const half = 11;
  const spread = 9;
  const ridge = 19;
  const [lx, ly] = at(x, y, -half, -spread);
  const [rx, ry] = at(x, y, half, -spread);
  const [bx, by] = at(x, y, half, spread);
  const [tx, ty] = at(x, y - ridge, half, 0);
  const [hx, hy] = at(x, y - ridge, -half, 0);
  poly(ctx, [rx, ry, bx, by, tx, ty], '#4f3d30');
  poly(ctx, [tx, ty, bx, by, bx - 5, by + 2.5], shade(LINEN, 0.76));
  // the cloth sags a little between its pegs
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(tx, ty);
  ctx.quadraticCurveTo((tx + rx) / 2 + 2, (ty + ry) / 2, rx, ry);
  ctx.lineTo(lx, ly);
  ctx.quadraticCurveTo((hx + lx) / 2 + 2, (hy + ly) / 2, hx, hy);
  ctx.fillStyle = LINEN;
  ctx.fill();
  for (const u of [0.1, 0.36, 0.62, 0.86]) {
    const stripe = (p: number, a: number, b: number) => a + (b - a) * p;
    const w = 0.1;
    poly(ctx, [stripe(u, hx, tx), stripe(u, hy, ty), stripe(u + w, hx, tx), stripe(u + w, hy, ty), stripe(u + w, lx, rx), stripe(u + w, ly, ry), stripe(u, lx, rx), stripe(u, ly, ry)], PAL.terracotta);
  }
  line(ctx, 1.6, PAL.woodDark, [...at(x, y, half + 0.5, 0), tx + 0.5, ty - 3]);
  line(ctx, 0.6, '#8a7a5e', [tx, ty, ...at(x, y, half + 8, 1)]);
  line(ctx, 0.6, '#8a7a5e', [hx, hy, ...at(x, y, -half - 5, -2)]);
}

function drawMegaron(ctx: Ctx, x: number, y: number) {
  // the chief's hall: two red columns between the porch walls, under a painted pediment
  const a = 10;
  const b = 11;
  const h = 15;
  groundShadow(ctx, x, y, 0.9);
  diamond(ctx, x, y, 0.9, '#dcc79c');
  const hx = x + 3;
  const hy = y - 2;
  block(ctx, hx, hy, a + 2, b + 2, 2.5, PAL.limestone);
  const fy = hy - 2.5;
  // the room, its door at the back of the porch
  const porch = 6;
  const [rx, ry] = at(hx, fy, 0, porch / 2);
  block(ctx, rx, ry, a, b - porch / 2, h, PAL.plasterWarm);
  panelLeft(ctx, hx, fy, -a, a, porch - b, 0, h, shade(PAL.plasterWarm, 0.78));
  panelLeft(ctx, hx, fy, -3.6, 3.6, porch - b, 0, 11.5, PAL.limestone);
  panelLeft(ctx, hx, fy, -2.6, 2.6, porch - b, 0, 10.5, PAL.woodDark);
  for (const u of [-a + 1, a - 1]) {
    const [wx, wy] = at(hx, fy, u, porch / 2 - b);
    block(ctx, wx, wy, 1, porch / 2, h, PAL.plasterWarm);
  }
  for (const u of [-3.6, 3.6]) redColumn(ctx, ...at(hx, fy, u, 1.2 - b), h);
  panelRight(ctx, hx, fy, a, -b, b, 0, 3, shade(PAL.limestone, 0.66));
  for (const v of [-1, 5]) panelRight(ctx, hx, fy, a, v, v + 2, 8, 11.5, '#3b3430');
  block(ctx, hx, fy - h, a + 0.6, b + 0.6, 1.5, PAL.marble);
  block(ctx, hx, fy - h - 1.5, a + 0.6, b + 0.6, 2, PAL.aegean);
  pediment(ctx, hx, fy - h - 3.5, a + 2, b + 1.5, 9);
  amphora(ctx, x - 19, y + 1, 0.7);
  amphora(ctx, x + 1, y + 13, 0.7);
}

/** Wooden column painted red, wider at the top as in the old palaces. */
function redColumn(ctx: Ctx, x: number, y: number, h: number) {
  drum(ctx, x, y, 1.9, 1.9, 1, PAL.limestone);
  drum(ctx, x, y - 1, 1.2, 1.7, h - 3, '#b5473a');
  drum(ctx, x, y - h + 2, 2.3, 2.3, 2, PAL.blackFigure);
}

/** The stoas line the two far sides of the square: half the square's side, and how deep they are, in pixels along the ground. */
const SIDE = 14;
const DEPTH = 8;
/** Where the colonnades run, measured from the middle of the square. */
const FRONT = SIDE - DEPTH;

function drawSquare(ctx: Ctx, x: number, y: number, t: number, grand: boolean) {
  // paved market square between two stoas, a statue in its middle and a stall by its side
  groundShadow(ctx, x, y, 0.96);
  box(ctx, x, y + 1, 0.96, 1.5, grand ? PAL.marbleShade : PAL.limestone);
  const fy = y - 0.5;
  for (const d of [-9, -2, 5]) {
    line(ctx, 0.5, 'rgba(120,100,80,0.35)', [...at(x, fy, -FRONT, d - 3), ...at(x, fy, SIDE, d - 3)]);
    line(ctx, 0.5, 'rgba(120,100,80,0.35)', [...at(x, fy, d + 3, -SIDE), ...at(x, fy, d + 3, FRONT)]);
  }
  const storeys = grand ? [11, 9] : [12];
  let top = fy;
  for (const [i, h] of storeys.entries()) top = stoaStorey(ctx, x, top, h, grand, i > 0);
  stoaRoof(ctx, x, top, 6);
  if (grand) flag(ctx, ...at(x, top - 6, -SIDE, SIDE), 12, PAL.aegean, t);
  stall(ctx, ...at(x, fy, 10.5, 0));
  monument(ctx, ...at(x, fy, 3, -5), grand);
  sack(ctx, ...at(x, fy, -3, -12));
  amphora(ctx, ...at(x, fy, 1, -13), 0.6);
}

/** One storey of both stoas on the floor at height y: shops at the back, columns on the square. Returns the height of its ceiling. */
function stoaStorey(ctx: Ctx, x: number, y: number, h: number, marble: boolean, upper: boolean) {
  // the walls run up behind the beams, to leave no gap under the next floor
  const back = h + 3.5;
  const wall = marble ? PAL.plaster : PAL.plasterWarm;
  panelLeft(ctx, x, y, -SIDE, SIDE, SIDE, 0, back, shade(wall, 0.8));
  panelRight(ctx, x, y, -SIDE, -SIDE, SIDE, 0, back, shade(wall, 0.66));
  for (const d of [-1.5, 3.5, 8.5]) {
    panelLeft(ctx, x, y, d, d + 2.6, SIDE, 0, h - 3, PAL.woodDark);
    panelRight(ctx, x, y, -SIDE, -d - 2.6, -d, 0, h - 3, shade(PAL.woodDark, 0.8));
  }
  panelLeft(ctx, x, y, -SIDE, -FRONT, -SIDE, 0, h, shade(wall, 0.94));
  panelRight(ctx, x, y, SIDE, FRONT, SIDE, 0, h, shade(wall, 0.72));
  if (upper) {
    panelLeft(ctx, x, y, -FRONT, SIDE, FRONT, 0, 2.5, shade(PAL.marble, 0.92));
    panelRight(ctx, x, y, -FRONT, -SIDE, FRONT, 0, 2.5, shade(PAL.marble, 0.76));
  }
  for (const d of [0, 4.9, 9.8, 14.7, 19]) {
    if (d) column(ctx, ...at(x, y, -FRONT, FRONT - d), h, 1.1);
    column(ctx, ...at(x, y, d - FRONT, FRONT), h, 1.1);
  }
  const band = (h0: number, h1: number, color: string) => {
    panelLeft(ctx, x, y, -FRONT, SIDE, FRONT, h + h0, h + h1, shade(color, 1));
    panelRight(ctx, x, y, -FRONT, -SIDE, FRONT, h + h0, h + h1, shade(color, 0.78));
    panelLeft(ctx, x, y, -SIDE, -FRONT, -SIDE, h + h0, h + h1, shade(color, 1));
    panelRight(ctx, x, y, SIDE, FRONT, SIDE, h + h0, h + h1, shade(color, 0.78));
  };
  band(0, 3.2, PAL.marble);
  band(0.9, 2.4, PAL.aegean);
  return y - h - 3.2;
}

/** Tiled lean-to roofs of the two stoas, meeting over the far corner; `rise` px from the eaves to the back walls. */
function stoaRoof(ctx: Ctx, x: number, y: number, rise: number) {
  const eave = FRONT - 1;
  const out = SIDE + 1;
  poly(ctx, [...at(x, y, -SIDE, -SIDE), ...at(x, y, -FRONT, -SIDE), ...at(x, y - rise, -SIDE, -SIDE)], shade(PAL.plasterWarm, 0.94));
  poly(ctx, [...at(x, y, SIDE, FRONT), ...at(x, y, SIDE, SIDE), ...at(x, y - rise, SIDE, SIDE)], shade(PAL.plasterWarm, 0.72));
  const lit = PAL.terracotta;
  const dim = shade(PAL.terracotta, 0.78);
  poly(ctx, [...at(x, y, -eave, -out), ...at(x, y, -eave, eave), ...at(x, y - rise, -SIDE, SIDE), ...at(x, y - rise, -SIDE, -out)], dim);
  poly(ctx, [...at(x, y, -eave, eave), ...at(x, y, out, eave), ...at(x, y - rise, out, SIDE), ...at(x, y - rise, -SIDE, SIDE)], lit);
  for (let d = 2; d < out + eave; d += 3) {
    // rows near the corner stop at the valley where the roofs meet
    line(ctx, 0.7, shade(PAL.terracotta, 0.84), [...at(x, y, d - eave, eave), ...at(x, y - rise, d - eave, SIDE)]);
    line(ctx, 0.7, shade(PAL.terracotta, 0.64), [...at(x, y, -eave, eave - d), ...at(x, y - rise, -SIDE, eave - d)]);
  }
  line(ctx, 1.4, PAL.terracottaDark, [...at(x, y, -eave, -out), ...at(x, y, -eave, eave), ...at(x, y, out, eave)]);
}

/** Orator in a draped cloak, one arm raised to the assembly, on an inscribed plinth: marble, or gilded bronze for a polis. */
function monument(ctx: Ctx, x: number, y: number, gilded: boolean) {
  const body = gilded ? '#e0ae48' : PAL.marble;
  box(ctx, x, y, 0.2, 1.5, PAL.marbleShade);
  box(ctx, x, y - 1.5, 0.14, 6, PAL.marble);
  box(ctx, x, y - 7.5, 0.17, 1.2, PAL.marble);
  const fy = y - 8.7;
  poly(ctx, [x - 2.4, fy, x + 2.6, fy, x + 2, fy - 9, x - 2, fy - 9], body);
  poly(ctx, [x + 0.4, fy, x + 2.6, fy, x + 2, fy - 9, x - 1, fy - 9], shade(body, 0.78));
  line(ctx, 1.4, body, [x - 1.8, fy - 8.2, x - 4.6, fy - 10, x - 5, fy - 13]);
  circle(ctx, x, fy - 11, 1.9, body);
}

/** Market stall under a striped awning, jars on its counter. */
function stall(ctx: Ctx, x: number, y: number) {
  const w = 3.6;
  for (const u of [-w, w]) line(ctx, 0.9, PAL.woodDark, [...at(x, y, u, 2), ...at(x, y - 10, u, 2)]);
  block(ctx, x, y, w, 1.8, 3, PAL.wood);
  for (const [u, c] of [[-2, PAL.fig], [0, PAL.barley], [2, PAL.olive]] as [number, string][]) circle(ctx, ...at(x, y - 3.6, u, 0), 1.1, c);
  for (const u of [-w, w]) line(ctx, 0.9, PAL.woodDark, [...at(x, y, u, -2.6), ...at(x, y - 7.5, u, -2.6)]);
  const strips = 4;
  for (let i = 0; i < strips; i++) {
    const u0 = -w - 0.6 + (i / strips) * (2 * w + 1.2);
    const u1 = u0 + (2 * w + 1.2) / strips;
    poly(ctx, [...at(x, y - 7.5, u0, -3.4), ...at(x, y - 7.5, u1, -3.4), ...at(x, y - 10.5, u1, 2.6), ...at(x, y - 10.5, u0, 2.6)], i % 2 ? LINEN : PAL.aegean);
  }
}
