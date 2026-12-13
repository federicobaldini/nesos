// Art for the foundry: a clay furnace blown by bellows, bronze poured into a mould and cast in ingots.
import type { BuildingArt, BuildingArtOpts } from './buildings';
import type { BuildingId } from '../../game/defs';
import { PAL, at, shade, poly, block, circle, diamond, disc, drum, groundShadow, line, panelLeft, smoke, type Ctx } from './primitives';

const CLAY = '#c98f5f';
const CLAY_DARK = '#9c6d47';
const LEATHER = '#a8693f';
const BRONZE = '#c98b3c';
const MOLTEN = '#ffae42';
const COLD = '#4a302a';

/** Clay shaft furnace on a ring of stones, narrowing to its open mouth, its fire door facing the bottom left. */
function furnace(ctx: Ctx, x: number, y: number, ember: string, lit: boolean) {
  drum(ctx, x, y, 10, 9.6, 3, PAL.rubble);
  drum(ctx, x, y - 3, 8.8, 7, 9, CLAY);
  drum(ctx, x, y - 12, 7.3, 7.1, 1.5, CLAY_DARK);
  drum(ctx, x, y - 13.5, 6.6, 4.8, 7, CLAY);
  drum(ctx, x, y - 20.5, 5.5, 5.5, 1.8, CLAY_DARK);
  disc(ctx, x, y - 22.3, 4, lit ? '#b5482a' : '#33261f');
  const arch = (r: number, h: number, color: string) => {
    ctx.beginPath();
    ctx.ellipse(x - 4.5, y - 0.6, r, h, 0, Math.PI, 0);
    ctx.fillStyle = color;
    ctx.fill();
  };
  arch(4.1, 8.6, PAL.limestone);
  arch(2.9, 6.8, ember);
}

/** Leather bellows between two boards hinged at the nozzle, which blows into the furnace; `open` goes from 0 (pressed) to 1. */
function bellows(ctx: Ctx, x: number, y: number, open: number) {
  const back = 5 + open * 5;
  const half = 3.6;
  const hinge = -5;
  const tail = 6;
  line(ctx, 2, '#5a5048', [...at(x, y - 2, hinge, 0), ...at(x, y - 3, hinge - 6, 0)]);
  // the skin, in folds from the hinge to the open end
  poly(ctx, [...at(x, y, hinge, -half * 0.5), ...at(x, y, tail, -half), ...at(x, y - back, tail, -half), ...at(x, y - 2, hinge, -half * 0.5)], LEATHER);
  poly(ctx, [...at(x, y, tail, -half), ...at(x, y, tail, half), ...at(x, y - back, tail, half), ...at(x, y - back, tail, -half)], shade(LEATHER, 0.72));
  for (const f of [0.35, 0.68]) line(ctx, 0.7, shade(LEATHER, 0.62), [...at(x, y - 1, hinge, -half * 0.5), ...at(x, y - back * f, tail, -half), ...at(x, y - back * f, tail, half)]);
  poly(ctx, [...at(x, y - 2, hinge, -half * 0.5), ...at(x, y - back, tail, -half), ...at(x, y - back, tail, half), ...at(x, y - 2, hinge, half * 0.5)], '#d0a06a');
  line(ctx, 1.5, PAL.woodDark, [...at(x, y - back, tail - 2, 0), ...at(x, y - back, tail + 3.5, 0)]);
}

/** Bronze ingot shaped like a stretched ox hide, as the ships carried them. */
function oxhideIngot(ctx: Ctx, x: number, y: number, color: string) {
  const corners = [at(x, y, -4.6, -3), at(x, y, 4.6, -3), at(x, y, 4.6, 3), at(x, y, -4.6, 3)];
  const hide = (up: number, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(corners[0][0], corners[0][1] - up);
    corners.forEach(([px, py], i) => {
      const [nx, ny] = corners[(i + 1) % 4];
      // the sides curve in towards the middle
      ctx.quadraticCurveTo((px + nx) / 2 + (x - (px + nx) / 2) * 0.3, (py + ny) / 2 + (y - (py + ny) / 2) * 0.3 - up, nx, ny - up);
    });
    ctx.fillStyle = fill;
    ctx.fill();
  };
  hide(0, shade(color, 0.66));
  hide(1.5, color);
}

/** Tiled lean-to against the back wall, a bench with finished bronzes under it. */
function leanTo(ctx: Ctx, x: number, y: number) {
  const [bx, by] = at(x, y, 6.5, 9);
  block(ctx, bx, by, 5, 1.8, 4, PAL.wood);
  drum(ctx, bx - 2.5, by - 5, 1, 1.9, 2.6, BRONZE);
  circle(ctx, bx + 2, by - 5, 2, BRONZE);
  circle(ctx, bx + 2, by - 5, 0.8, shade(BRONZE, 0.7));
  for (const u of [0, 13]) line(ctx, 1.5, PAL.woodDark, [...at(x, y, u, 5), ...at(x, y - 13, u, 5)]);
  poly(ctx, [...at(x, y - 13, -1, 4), ...at(x, y - 13, 14, 4), ...at(x, y - 18, 14, 14), ...at(x, y - 18, -1, 14)], PAL.terracotta);
  for (let u = 2; u < 13; u += 3) line(ctx, 0.8, shade(PAL.terracotta, 0.82), [...at(x, y - 13, u, 4), ...at(x, y - 18, u, 14)]);
  line(ctx, 1.5, PAL.terracottaDark, [...at(x, y - 13, -1, 4), ...at(x, y - 13, 14, 4), ...at(x, y - 18, 14, 14)]);
}

function drawFoundry(ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) {
  // smelters' yard: the furnace and its bellows, a mould just filled, ingots ready for the ships
  const ember = o.working ? (Math.sin(t * 9) > 0 ? MOLTEN : '#ff8c2a') : COLD;
  groundShadow(ctx, x, y, 0.88);
  diamond(ctx, x, y, 0.9, '#cdb58a');
  block(ctx, ...at(x, y, 0, 13), 14, 1, 12, '#b5ab99');
  block(ctx, ...at(x, y, -13, 0), 1, 13, 9, '#b5ab99');
  panelLeft(ctx, x, y, -13, 13, 12, 0, 2.5, '#8f8678');
  leanTo(ctx, x, y);
  const [fx, fy] = at(x, y, -4, 1.5);
  furnace(ctx, fx, fy, ember, o.working);
  if (o.working) smoke(ctx, fx, fy - 25, t);
  bellows(ctx, ...at(x, y, 9.5, -1), o.working ? (1 + Math.sin(t * 2.6)) / 2 : 0.6);
  const [mx, my] = at(x, y, -4, -11.5);
  block(ctx, mx, my, 5, 2.6, 2.5, PAL.limestone);
  poly(ctx, [...at(mx, my - 2.5, -3.8, -1.4), ...at(mx, my - 2.5, 3.8, -1.4), ...at(mx, my - 2.5, 3.8, 1.4), ...at(mx, my - 2.5, -3.8, 1.4)], o.working ? MOLTEN : BRONZE);
  const [ix, iy] = at(x, y, 7, -12.5);
  for (let i = 0; i < 2; i++) oxhideIngot(ctx, ix + (i % 2), iy - i * 2, i % 2 ? '#b07a33' : BRONZE);
}

export const FOUNDRY_ART: Partial<Record<BuildingId, BuildingArt>> = { foundry: drawFoundry };
