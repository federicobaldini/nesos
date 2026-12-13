// Art for the presses: the beam press of the oil makers and the treading vat of the winery.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, at, shade, box, circle, diamond, disc, drum, gable, groundShadow, line, openShed, panelRight, wall, door, type Ctx } from './primitives';
import { amphora, oliveTree } from './props';

const OIL = '#b9a233';
const GRAPES = '#6b3a6b';
const GRAPES_LIGHT = '#7b4a8a';

/** Stone basin where a roller crushes the olives, turned by a bar. */
function crusher(ctx: Ctx, x: number, y: number, angle: number) {
  drum(ctx, x, y, 6.2, 6.6, 3.5, PAL.limestone);
  disc(ctx, x, y - 3.5, 5.2, '#6b6a3f');
  const rx = x + Math.cos(angle) * 2.6;
  const ry = y - 3.5 + Math.sin(angle) * 1.3;
  const roller = () => {
    drum(ctx, rx, ry, 2.2, 2.2, 4, PAL.rubble);
    line(ctx, 1.1, PAL.woodDark, [x, y - 8.5, x + Math.cos(angle) * 8.5, y - 6.5 + Math.sin(angle) * 4.2]);
  };
  const behind = Math.sin(angle) < 0;
  if (behind) roller();
  line(ctx, 1.6, PAL.woodDark, [x, y - 3.5, x, y - 10]);
  if (!behind) roller();
}

/** Round mats of crushed olives piled on the press bed, their oil running into a vat. */
function matStack(ctx: Ctx, x: number, y: number, squeeze: number) {
  drum(ctx, x, y, 6.4, 6.4, 2.5, PAL.limestone);
  const mats = 4;
  const thick = 2 - squeeze * 0.15;
  for (let i = 0; i < mats; i++) drum(ctx, x, y - 2.5 - i * thick, 4.4, 4.4, thick, i % 2 ? '#a08a54' : '#857245');
  drum(ctx, x, y - 2.5 - mats * thick, 3.6, 3.6, 1.4, PAL.wood);
  return y - 3.9 - mats * thick;
}

function drawOilpress(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // beam press: the beam, held in the wall of the press house and weighted with a stone, squeezes the mats of crushed olives
  groundShadow(ctx, x, y, 0.85);
  diamond(ctx, x, y, 0.88, '#d3bf93');
  oliveTree(ctx, x + 14, y - 4, o.working ? t : 0, 0.9);
  const [hx, hy] = at(x, y, -8.5, 2);
  wall(ctx, hx, hy, 0.4, 15, PAL.plasterWarm);
  door(ctx, hx, hy, 0.4, 0.5);
  gable(ctx, hx, hy - 15, 0.48, 7, PAL.terracotta, PAL.plasterWarm);
  const squeeze = o.working ? (1 + Math.sin(t * 1.2)) / 2 : 0;
  // the slot in the wall the beam pivots in
  panelRight(ctx, hx, hy, 6.4, -1.8, 1.8, 9, 14.5, '#3b2c22');
  const [px, py] = at(x, y, 4.5, 2);
  const bedTop = matStack(ctx, px, py, squeeze);
  // the beam runs straight from the slot over the mats to the stone at its end
  const [wx, wy] = at(hx, hy - 12, 6.4, 0);
  const ex = x + 16.5;
  const ey = wy + ((bedTop - 1.6 - wy) / (px - wx)) * (ex - wx);
  line(ctx, 3.4, PAL.wood, [wx, wy, ex, ey]);
  line(ctx, 1, shade(PAL.wood, 1.25), [wx, wy - 1.2, ex, ey - 1.2]);
  line(ctx, 0.9, '#d9c48c', [ex - 1.5, ey - 1.5, ex - 1.5, ey + 5]);
  box(ctx, ex - 1.5, ey + 8.5, 0.13, 4.5, PAL.rubble);
  // spout and vat of new oil
  const [vx, vy] = at(x, y, 4, -7);
  line(ctx, 1.8, PAL.limestone, [...at(px, py - 2.5, 0, -5), vx, vy - 4.5]);
  drum(ctx, vx, vy, 3.6, 4, 3.5, '#c98a5c');
  disc(ctx, vx, vy - 3.5, 3, OIL);
  crusher(ctx, ...at(x, y, -7, -11), o.working ? t * 1.2 : 0.6);
  for (const u of [8, 11.5]) amphora(ctx, ...at(x, y, u, -11.5), 0.7);
}

/** Wicker basket heaped with grapes. */
function grapeBasket(ctx: Ctx, x: number, y: number) {
  drum(ctx, x, y, 3, 3.9, 4, '#a9793f');
  for (const [dx, dy, c] of [[-2, -4.6, GRAPES], [2, -4.6, GRAPES], [0, -4.2, GRAPES_LIGHT], [-1, -6.2, GRAPES_LIGHT], [1.2, -6.2, GRAPES]] as [number, number, string][])
    circle(ctx, x + dx, y + dy, 1.6, c);
}

/** Vine trained along the right-hand wall of a house, from its foot near the front corner. */
function wallVine(ctx: Ctx, x: number, y: number, u: number, half: number) {
  line(ctx, 1.3, '#7a5a3c', [...at(x, y, u, -half + 2), ...at(x, y - 8, u, -half + 2.6), ...at(x, y - 10.5, u, half - 2)]);
  for (let i = 0; i < 5; i++) {
    const [lx, ly] = at(x, y - 10.5, u, -half + 2.2 + i * ((2 * half - 4) / 4));
    if (i % 2) circle(ctx, lx, ly + 3, 1.4, GRAPES);
    circle(ctx, lx, ly, 2.3, i % 2 ? PAL.oliveDark : '#6f9a4a');
  }
}

/** Stone vat where the grapes are trodden, must running from its spout into a jar sunk in the ground. */
function treadingVat(ctx: Ctx, x: number, y: number) {
  box(ctx, x, y, 0.36, 6, PAL.limestone);
  diamond(ctx, x, y - 6, 0.29, '#8d7f68');
  diamond(ctx, x, y - 5.4, 0.26, '#6b2a45');
  for (const [dx, dy] of [[-3, -5.6], [1, -4], [2.5, -6.6], [-0.5, -7]]) circle(ctx, x + dx, y + dy, 1, GRAPES_LIGHT);
  const [sx, sy] = at(x, y - 3, 0, -5.8);
  line(ctx, 2, PAL.marble, [sx, sy, sx - 2.5, sy + 1.2]);
  line(ctx, 1, '#8a3558', [sx - 2.5, sy + 1.4, sx - 2.7, sy + 5]);
  drum(ctx, sx - 2.8, sy + 6.5, 2.6, 3, 2, '#c98a5c');
  disc(ctx, sx - 2.8, sy + 4.5, 2.2, '#6b2a45');
}

function drawWinery(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // press house under a vine, the treading vat beneath its awning, jars of wine and a basket of grapes to tread
  groundShadow(ctx, x, y, 0.82);
  diamond(ctx, x, y, 0.84, '#dcc79c');
  const [hx, hy] = at(x, y, -1, 7);
  wall(ctx, hx, hy, 0.46, 14, PAL.plaster);
  door(ctx, hx, hy, 0.46, 0.8);
  gable(ctx, hx, hy - 14, 0.54, 8, PAL.terracotta, PAL.plaster);
  wallVine(ctx, hx, hy, 7.4, 7.4);
  const [vx, vy] = at(x, y, -6, -6);
  treadingVat(ctx, vx, vy);
  openShed(ctx, vx, vy, 0.4, 17, 4, PAL.thatch);
  grapeBasket(ctx, ...at(x, y, 4, -8));
  for (const v of [-0.5, -4, -7.5]) amphora(ctx, ...at(x, y, 11, v), 0.75);
}

export const PRESS_ART: Partial<Record<BuildingId, BuildingArt>> = {
  oilpress: drawOilpress,
  winery: drawWinery,
};
