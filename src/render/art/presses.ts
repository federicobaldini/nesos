// Art for the presses: the beam press of the oil makers.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, at, shade, box, diamond, disc, drum, gable, groundShadow, line, panelRight, wall, door, type Ctx } from './primitives';
import { amphora, oliveTree } from './props';

const OIL = '#b9a233';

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

export const PRESS_ART: Partial<Record<BuildingId, BuildingArt>> = {
  oilpress: drawOilpress,
};
