// Art for the cottages: seven ancient Greek house plans around a walled yard, each in warm or white plaster.
import type { BuildingArtOpts } from './buildings';
import { PAL, shade, poly, at, block, circle, line, panelLeft, panelRight, groundShadow, type Ctx } from './primitives';
import { amphora, column, oliveTree } from './props';

/** Part of the plot: from u0 to u1 px toward the bottom right, from v0 to v1 toward the top right (see `at`). */
interface Plan {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

type HousePlan = (ctx: Ctx, x: number, y: number, plaster: string) => void;

/** Half the side of the plot, in px. */
const PLOT = 11.5;
const YARD_WALL = 4.5;
const DARK = '#3b3430';
const YARD = '#dcc79c';
/** How far the eaves reach past the walls. */
const EAVES = 1;

/** Corner of a plan lifted `h` px. */
function up(x: number, y: number, u: number, v: number, h: number): [number, number] {
  const [px, py] = at(x, y, u, v);
  return [px, py - h];
}

/** Solid of height h over a plan. */
function solid(ctx: Ctx, x: number, y: number, p: Plan, h: number, color: string) {
  const [cx, cy] = at(x, y, (p.u0 + p.u1) / 2, (p.v0 + p.v1) / 2);
  block(ctx, cx, cy, (p.u1 - p.u0) / 2, (p.v1 - p.v0) / 2, h, color);
}

/** Plastered rooms on a rubble-stone socle. */
function rooms(ctx: Ctx, x: number, y: number, p: Plan, h: number, plaster: string) {
  solid(ctx, x, y, p, h, plaster);
  panelLeft(ctx, x, y, p.u0, p.u1, p.v0, 0, 2.5, shade(PAL.limestone, 0.86));
  panelRight(ctx, x, y, p.u1, p.v0, p.v1, 0, 2.5, shade(PAL.limestone, 0.66));
}

function doorLeft(ctx: Ctx, x: number, y: number, u: number, v: number, from = 0) {
  panelLeft(ctx, x, y, u - 2.1, u + 2.1, v, from, from + 9.2, shade(PAL.limestone, 0.95));
  panelLeft(ctx, x, y, u - 1.5, u + 1.5, v, from, from + 8.2, PAL.woodDark);
}

function doorRight(ctx: Ctx, x: number, y: number, u: number, v: number) {
  panelRight(ctx, x, y, u, v - 2.1, v + 2.1, 0, 9.2, shade(PAL.limestone, 0.8));
  panelRight(ctx, x, y, u, v - 1.5, v + 1.5, 0, 8.2, shade(PAL.woodDark, 0.8));
}

/** Small high windows, as Greek houses had toward the street. */
const windowLeft = (ctx: Ctx, x: number, y: number, u: number, v: number, h: number) => panelLeft(ctx, x, y, u - 0.9, u + 0.9, v, h, h + 3, DARK);
const windowRight = (ctx: Ctx, x: number, y: number, u: number, v: number, h: number) => panelRight(ctx, x, y, u, v - 0.9, v + 0.9, h, h + 3, DARK);

/** Sloping sheet of tiles from its low edge a-b to its high edge c-d (c above b), with the cover tiles running down it. */
function tiles(ctx: Ctx, a: number[], b: number[], c: number[], d: number[], light: number) {
  poly(ctx, [...a, ...b, ...c, ...d], shade(PAL.terracotta, light));
  const rows = Math.max(3, Math.round(Math.abs(b[0] - a[0]) / 3.2));
  const between = (p: number[], q: number[], k: number) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  for (let i = 1; i < rows; i++) line(ctx, 0.7, shade(PAL.terracotta, light * 0.83), [...between(a, b, i / rows), ...between(d, c, i / rows)]);
}

/** Thickness of a roof seen along its edge. */
function roofEdge(ctx: Ctx, a: number[], b: number[], light: number) {
  poly(ctx, [...a, ...b, b[0], b[1] + 1.5, a[0], a[1] + 1.5], shade(PAL.terracotta, light));
}

/** One slope falling toward the bottom left, on walls `h` px high at the front and `rise` more at the back. */
function slopeLeft(ctx: Ctx, x: number, y: number, p: Plan, h: number, rise: number, plaster: string) {
  poly(ctx, [...up(x, y, p.u1, p.v0, h), ...up(x, y, p.u1, p.v1, h), ...up(x, y, p.u1, p.v1, h + rise)], shade(plaster, 0.74));
  const a = up(x, y, p.u0 - EAVES, p.v0 - EAVES, h);
  const b = up(x, y, p.u1 + EAVES, p.v0 - EAVES, h);
  const c = up(x, y, p.u1 + EAVES, p.v1, h + rise + 1);
  const d = up(x, y, p.u0 - EAVES, p.v1, h + rise + 1);
  tiles(ctx, a, b, c, d, 1);
  roofEdge(ctx, a, b, 0.6);
  roofEdge(ctx, b, c, 0.5);
}

/** One slope falling toward the bottom right. */
function slopeRight(ctx: Ctx, x: number, y: number, p: Plan, h: number, rise: number, plaster: string) {
  poly(ctx, [...up(x, y, p.u0, p.v0, h), ...up(x, y, p.u1, p.v0, h), ...up(x, y, p.u0, p.v0, h + rise)], shade(plaster, 0.94));
  const a = up(x, y, p.u1 + EAVES, p.v0 - EAVES, h);
  const b = up(x, y, p.u1 + EAVES, p.v1, h);
  const c = up(x, y, p.u0, p.v1, h + rise + 1);
  const d = up(x, y, p.u0, p.v0 - EAVES, h + rise + 1);
  tiles(ctx, a, b, c, d, 0.82);
  roofEdge(ctx, a, b, 0.5);
  roofEdge(ctx, d, a, 0.62);
}

/** Low gable with its ridge toward the bottom right: the near slope and the gable end on the right are seen. */
function gableAlong(ctx: Ctx, x: number, y: number, p: Plan, h: number, rise: number, plaster: string) {
  const mid = (p.v0 + p.v1) / 2;
  const ridge = [up(x, y, p.u0 - EAVES, mid, h + rise), up(x, y, p.u1 + EAVES, mid, h + rise)];
  const back = [up(x, y, p.u0 - EAVES, p.v1 + EAVES, h), up(x, y, p.u1 + EAVES, p.v1 + EAVES, h)];
  const front = [up(x, y, p.u0 - EAVES, p.v0 - EAVES, h), up(x, y, p.u1 + EAVES, p.v0 - EAVES, h)];
  poly(ctx, [...back[0], ...back[1], ...ridge[1], ...ridge[0]], shade(PAL.terracotta, 0.75));
  poly(ctx, [...up(x, y, p.u1, p.v0, h), ...up(x, y, p.u1, p.v1, h), ...up(x, y, p.u1, mid, h + rise - 0.5)], shade(plaster, 0.74));
  roofEdge(ctx, back[1], ridge[1], 0.5);
  tiles(ctx, front[0], front[1], ridge[1], ridge[0], 1);
  roofEdge(ctx, front[0], front[1], 0.6);
  roofEdge(ctx, front[1], ridge[1], 0.5);
}

/** Low gable with its ridge toward the top right: the house shows its pediment at the bottom left. */
function gableFacing(ctx: Ctx, x: number, y: number, p: Plan, h: number, rise: number, plaster: string) {
  const mid = (p.u0 + p.u1) / 2;
  const front = p.v0 - EAVES;
  const ridge = [up(x, y, mid, front, h + rise), up(x, y, mid, p.v1 + EAVES, h + rise)];
  const left = [up(x, y, p.u0 - EAVES, front, h), up(x, y, p.u0 - EAVES, p.v1 + EAVES, h)];
  const right = [up(x, y, p.u1 + EAVES, front, h), up(x, y, p.u1 + EAVES, p.v1 + EAVES, h)];
  poly(ctx, [...left[0], ...left[1], ...ridge[1], ...ridge[0]], shade(PAL.terracotta, 1.1));
  tiles(ctx, right[0], right[1], ridge[1], ridge[0], 0.8);
  poly(ctx, [...up(x, y, p.u0, p.v0, h), ...up(x, y, p.u1, p.v0, h), ...up(x, y, mid, p.v0, h + rise - 0.5)], shade(plaster, 0.94));
  roofEdge(ctx, right[0], right[1], 0.5);
  roofEdge(ctx, left[0], ridge[0], 0.66);
  roofEdge(ctx, ridge[0], right[0], 0.66);
}

/** Flat clay roof behind a low parapet, on walls `h` px high. */
function flatRoof(ctx: Ctx, x: number, y: number, p: Plan, h: number, plaster: string) {
  const t = 1.1;
  const top = y - h;
  solid(ctx, x, top, { ...p, v0: p.v1 - t }, 2, plaster);
  solid(ctx, x, top, { ...p, u1: p.u0 + t }, 2, plaster);
  const floor = [at(x, top, p.u0 + t, p.v0), at(x, top, p.u1, p.v0), at(x, top, p.u1, p.v1 - t), at(x, top, p.u0 + t, p.v1 - t)];
  poly(ctx, floor.flat(), shade(YARD, 0.95));
  solid(ctx, x, top, { ...p, v1: p.v0 + t }, 2, plaster);
  solid(ctx, x, top, { ...p, u0: p.u1 - t }, 2, plaster);
}

/** Ends of the roof beams showing through the wall at the bottom left. */
function beamEnds(ctx: Ctx, x: number, y: number, p: Plan, h: number) {
  for (let u = p.u0 + 2; u < p.u1 - 1; u += 3) panelLeft(ctx, x, y, u - 0.5, u + 0.5, p.v0 - 0.4, h - 1.6, h - 0.5, PAL.woodDark);
}

function post(ctx: Ctx, x: number, y: number, u: number, v: number, h: number) {
  const [px, py] = at(x, y, u, v);
  line(ctx, 1.5, PAL.wood, [px, py, px, py - h]);
}

/** Amphora standing at a point of the plot. */
function jar(ctx: Ctx, x: number, y: number, u: number, v: number, size: number) {
  const [px, py] = at(x, y, u, v);
  amphora(ctx, px, py, size);
}

/** Rooms on two sides of the yard, their roofs shedding the rain into it. */
const drawCourtyardHouse: HousePlan = (ctx, x, y, plaster) => {
  const back = { u0: -PLOT, u1: PLOT, v0: 3, v1: PLOT };
  const side = { u0: -PLOT, u1: -3.5, v0: -PLOT, v1: 3 };
  rooms(ctx, x, y, back, 12, plaster);
  doorLeft(ctx, x, y, 1, back.v0);
  windowLeft(ctx, x, y, 7, back.v0, 6.5);
  windowRight(ctx, x, y, back.u1, 7, 6.5);
  slopeLeft(ctx, x, y, back, 12, 5, plaster);
  rooms(ctx, x, y, side, 10, plaster);
  doorRight(ctx, x, y, side.u1, -3);
  windowLeft(ctx, x, y, -7.5, side.v0, 5.5);
  slopeRight(ctx, x, y, side, 10, 4, plaster);
  jar(ctx, x, y, 8.5, 0.5, 0.6);
};

/** Pastas house: a deep porch on wooden posts runs the whole front, under the same roof as the rooms. */
const drawPorchHouse: HousePlan = (ctx, x, y, plaster) => {
  const inner = { u0: -PLOT, u1: PLOT, v0: 3, v1: PLOT };
  const porch = -3;
  rooms(ctx, x, y, inner, 14, plaster);
  doorLeft(ctx, x, y, -5, inner.v0);
  doorLeft(ctx, x, y, 5, inner.v0);
  windowRight(ctx, x, y, inner.u1, 7.5, 7);
  for (const u of [-10.5, -3.5, 3.5, 10.5]) post(ctx, x, y, u, porch, 11);
  slopeLeft(ctx, x, y, { ...inner, v0: porch }, 11, 7, plaster);
  jar(ctx, x, y, 7, -6, 0.6);
  jar(ctx, x, y, 4, -6.5, 0.5);
};

/** Island house: flat clay roofs at two heights, with a vine pergola on the terrace. */
const drawTerraceHouse: HousePlan = (ctx, x, y, plaster) => {
  const high = { u0: -PLOT, u1: -2, v0: 0, v1: PLOT };
  const low = { u0: -2, u1: PLOT, v0: 0, v1: PLOT };
  rooms(ctx, x, y, high, 19, plaster);
  windowLeft(ctx, x, y, -7, high.v0, 12);
  beamEnds(ctx, x, y, high, 19);
  flatRoof(ctx, x, y, high, 19, plaster);
  rooms(ctx, x, y, low, 11, plaster);
  doorLeft(ctx, x, y, 2, low.v0);
  windowLeft(ctx, x, y, 8, low.v0, 5.5);
  windowRight(ctx, x, y, low.u1, 6, 5.5);
  beamEnds(ctx, x, y, low, 11);
  flatRoof(ctx, x, y, low, 11, plaster);
  roofPergola(ctx, x, y - 11, { u0: 0.5, u1: 10, v0: 1.8, v1: 9.5 });
  jar(ctx, x, y, -7, -3.5, 0.65);
};

/** Four posts, beams and a vine over them. */
function roofPergola(ctx: Ctx, x: number, y: number, p: Plan) {
  const h = 9;
  for (const v of [p.v1, p.v0]) {
    for (const u of [p.u0, p.u1]) post(ctx, x, y, u, v, h);
    line(ctx, 1.3, PAL.wood, [...up(x, y, p.u0 - 1, v, h), ...up(x, y, p.u1 + 1, v, h)]);
  }
  for (let u = p.u0; u <= p.u1; u += 2.3) line(ctx, 0.9, shade(PAL.wood, 1.12), [...up(x, y, u, p.v0 - 1, h + 0.7), ...up(x, y, u, p.v1 + 1, h + 0.7)]);
  const w = p.u1 - p.u0;
  const d = p.v1 - p.v0;
  for (let i = 0; i < 26; i++) {
    // leaves scattered by two steps that never line up, leaving some of the beams bare
    const [lx, ly] = up(x, y, p.u0 + ((i * 3.7) % w), p.v0 + ((i * 4.9) % d), h + 1.2);
    circle(ctx, lx, ly, 1.6, i % 3 ? '#5d9144' : '#7bb05a');
  }
}

/** Tower house of the countryside: a flat-topped stone keep with a balcony, and a low wing beside it. */
const drawTowerHouse: HousePlan = (ctx, x, y, plaster) => {
  const tower = { u0: -PLOT, u1: 0, v0: 0, v1: PLOT };
  const wing = { u0: 0, u1: PLOT, v0: 1.5, v1: PLOT };
  const floor = 15;
  rooms(ctx, x, y, tower, 29, plaster);
  doorLeft(ctx, x, y, -3.5, tower.v0);
  windowLeft(ctx, x, y, -9, tower.v0, 6.5);
  windowRight(ctx, x, y, tower.u1, 6, 21);
  flatRoof(ctx, x, y, tower, 29, plaster);
  doorLeft(ctx, x, y, -5.7, tower.v0, floor);
  balcony(ctx, x, y, { u0: -10, u1: -1.5, v0: -3.2, v1: 0 }, floor);
  rooms(ctx, x, y, wing, 9.5, plaster);
  windowLeft(ctx, x, y, 6, wing.v0, 5);
  windowRight(ctx, x, y, wing.u1, 6.5, 4.5);
  slopeRight(ctx, x, y, wing, 9.5, 4.5, plaster);
  jar(ctx, x, y, 7, -2.5, 0.65);
};

/** Wooden balcony on brackets, its rail toward the bottom left. */
function balcony(ctx: Ctx, x: number, y: number, p: Plan, h: number) {
  for (const u of [p.u0 + 1, p.u1 - 1]) line(ctx, 1, PAL.woodDark, [...up(x, y, u, p.v1, h - 4), ...up(x, y, u, p.v0 + 0.5, h - 1)]);
  solid(ctx, x, y - h + 1, p, 1, PAL.wood);
  const rail = h + 4;
  for (let u = p.u0; u <= p.u1 + 0.1; u += (p.u1 - p.u0) / 5) line(ctx, 0.7, PAL.woodDark, [...up(x, y, u, p.v0, h), ...up(x, y, u, p.v0, rail)]);
  line(ctx, 1, PAL.wood, [...up(x, y, p.u0, p.v0, rail), ...up(x, y, p.u1, p.v0, rail), ...up(x, y, p.u1, p.v1, rail)]);
}

/** Two storeys under a low gable, the upper one (the women's rooms) reached by a stone stair outside. */
const drawStairHouse: HousePlan = (ctx, x, y, plaster) => {
  const home = { u0: -PLOT, u1: 6.5, v0: 0.5, v1: PLOT };
  const landing = 10;
  const steps = 6;
  rooms(ctx, x, y, home, 21, plaster);
  doorLeft(ctx, x, y, -7.5, home.v0, landing);
  windowLeft(ctx, x, y, 1.5, home.v0, 14);
  doorRight(ctx, x, y, home.u1, 4);
  windowRight(ctx, x, y, home.u1, 8.5, 14);
  windowRight(ctx, x, y, home.u1, 3.5, 14);
  gableAlong(ctx, x, y, home, 21, 5, plaster);
  const stair = { v0: -3.2, v1: home.v0 };
  solid(ctx, x, y, { ...stair, u0: -10.5, u1: -4.5 }, landing, PAL.limestone);
  for (let i = 0; i < steps; i++) {
    const u0 = -4.5 + i * 1.8;
    solid(ctx, x, y, { ...stair, u0, u1: u0 + 1.8 }, landing * (1 - (i + 1) / (steps + 1)), PAL.limestone);
  }
  jar(ctx, x, y, 8.8, 8, 0.55);
};

/** House of a well-off family: marble columns around a court paved with a pebble mosaic. */
const drawPeristyleHouse: HousePlan = (ctx, x, y, plaster) => {
  const back = { u0: -PLOT, u1: PLOT, v0: 5.5, v1: PLOT };
  const reach = 3.5;
  const front = back.v0 - reach;
  const side = { u0: -PLOT, u1: -6, v0: -PLOT, v1: front };
  const h = 11;
  mosaicFloor(ctx, x, y);
  rooms(ctx, x, y, back, h + 2, plaster);
  doorLeft(ctx, x, y, 3.5, back.v0);
  windowRight(ctx, x, y, back.u1, 8.5, 6.5);
  for (const u of [-1.5, 4.5, 10.5]) column(ctx, ...at(x, y, u, front), h - 1, 1.1);
  slopeLeft(ctx, x, y, { ...back, v0: front }, h, 5.5, plaster);
  rooms(ctx, x, y, side, h, plaster);
  const right = side.u1 + reach;
  for (const v of [-3.5, -10.5]) column(ctx, ...at(x, y, right, v), h - 1, 1.1);
  slopeRight(ctx, x, y, { ...side, u1: right }, h, 5.5, plaster);
  windowLeft(ctx, x, y, -9, side.v0, 6);
};

/** Pebble mosaic in the open part of the court: a blue border around a white star. */
function mosaicFloor(ctx: Ctx, x: number, y: number) {
  const [cx, cy] = at(x, y, 4.5, -4.7);
  block(ctx, cx, cy, 4.6, 4.3, 0, PAL.aegean);
  block(ctx, cx, cy, 3.6, 3.3, 0, PAL.marble);
  block(ctx, cx, cy, 2, 1.8, 0, PAL.terracotta);
}

/** Megaron: one long hall behind a porch with two posts, its gable toward the street. */
const drawMegaron: HousePlan = (ctx, x, y, plaster) => {
  const hall = { u0: -8, u1: 6.5, v0: 0, v1: PLOT };
  const porch = -5.5;
  const h = 13;
  rooms(ctx, x, y, { ...hall, u1: hall.u0 + 1.5, v0: porch }, h, plaster);
  rooms(ctx, x, y, hall, h, plaster);
  doorLeft(ctx, x, y, -0.7, hall.v0);
  windowRight(ctx, x, y, hall.u1, 3.5, 7);
  windowRight(ctx, x, y, hall.u1, 8, 7);
  // the side walls run on to flank the porch
  rooms(ctx, x, y, { ...hall, u0: hall.u1 - 1.5, v0: porch, v1: 0 }, h, plaster);
  for (const u of [-3, 1.8]) post(ctx, x, y, u, porch + 0.5, h);
  solid(ctx, x, y - h, { ...hall, v0: porch, v1: porch + 1.2 }, 1.4, PAL.wood);
  gableFacing(ctx, x, y, { ...hall, v0: porch }, h + 1.4, 7.5, plaster);
  jar(ctx, x, y, 9, -3, 0.65);
};

interface House {
  draw: HousePlan;
  /** Height of its highest point over the middle of the tile, for what floats above it. */
  top: number;
  /** Where the olive tree of the white houses grows; none where the court is paved. */
  olive?: [number, number];
  /** The house leaves a strip of yard along its right side, walled too. */
  sideYard?: boolean;
}

const HOUSES: House[] = [
  { draw: drawCourtyardHouse, top: 30, olive: [5.5, -7] },
  { draw: drawPorchHouse, top: 31, olive: [-7, -7] },
  { draw: drawTerraceHouse, top: 33, olive: [7.5, -7] },
  { draw: drawTowerHouse, top: 43, olive: [-8, -7] },
  { draw: drawStairHouse, top: 35, olive: [4, -8], sideYard: true },
  { draw: drawPeristyleHouse, top: 30 },
  { draw: drawMegaron, top: 29, olive: [-9, -8], sideYard: true },
];

/** Every plan in both plasters: the two never fall in step, as the plans are an odd number. */
export const HOUSE_LOOKS = HOUSES.length * 2;

const houseOf = (variant: number) => HOUSES[variant % HOUSES.length];

/** How high a cottage's roof reaches over the middle of its tile, in world pixels. */
export const houseTop = (variant: number) => houseOf(variant).top;

/** Low wall along the two near sides of the yard, with the gate to the street on the right. */
function yardWall(ctx: Ctx, x: number, y: number, plaster: string, sideYard = false) {
  const t = 1.2;
  solid(ctx, x, y, { u0: PLOT - t, u1: PLOT, v0: -2.5, v1: sideYard ? PLOT : 2 }, YARD_WALL, plaster);
  solid(ctx, x, y, { u0: -PLOT, u1: PLOT, v0: -PLOT, v1: -PLOT + t }, YARD_WALL, plaster);
  solid(ctx, x, y, { u0: PLOT - t, u1: PLOT, v0: -PLOT, v1: -7 }, YARD_WALL, plaster);
}

export function drawHouse(ctx: Ctx, x: number, y: number, _t: number, o: BuildingArtOpts) {
  const white = o.variant % 2 === 1;
  const plaster = white ? PAL.plaster : PAL.plasterWarm;
  groundShadow(ctx, x, y, 0.76);
  solid(ctx, x, y, { u0: -PLOT, u1: PLOT, v0: -PLOT, v1: PLOT }, 0, YARD);
  const house = houseOf(o.variant);
  house.draw(ctx, x, y, plaster);
  if (white && house.olive) oliveTree(ctx, ...at(x, y, ...house.olive), 0, 0.5);
  yardWall(ctx, x, y, plaster, house.sideYard);
}
