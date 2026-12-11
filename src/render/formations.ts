// Soldiers drawn in ranks: a block of figures facing the enemy or the way they march, shared by raids and expeditions.
import type { SoldierAction } from './art/people';
import type { PeopleSprites, SoldierKind } from './sprites';
import { LAND_H, iso, type DrawItem, type Scene } from './view';

export type PlacedItem = DrawItem & { px: number; py: number };

/** One side's figures around a spot. */
export interface Squad {
  kind: SoldierKind;
  count: number;
  action: SoldierAction;
  /** 1 facing right on screen, -1 left. */
  facing: 1 | -1;
  /** Pixels from the spot to the front rank, along the way it faces (negative: the front stands short of the spot). */
  front: number;
}

/** Figures side by side in a file, and files one behind the other: at most this many figures are drawn per side. */
const PER_FILE = 3;
const MAX_FILES = 3;
export const MAX_SHOWN = PER_FILE * MAX_FILES;
/** Pixels between files, and between the figures of a file (every other file is staggered by half). */
const FILE_DX = 7;
const ROW_DY = 4.6;
/** Middle of a file first, then above and below it: the front file looks full even with one or two men. */
const ROW_SLOT = [0, -1, 1];
/** Each figure's step or blow is out of time with his neighbours', by this many seconds per place in the block. */
const TIME_SHIFT = 0.23;
/** Small fixed nudges in pixels, so a block never looks stamped out. */
const JITTER: [number, number][] = [
  [0, 0],
  [0.8, -0.4],
  [-0.6, 0.5],
  [0.4, 0.6],
  [-0.9, -0.3],
  [0.7, 0.2],
  [-0.3, -0.6],
  [1, 0.4],
  [-0.7, 0.1],
];
/** Pixels between the two front ranks while they fight. */
export const CLASH_GAP = 4.5;
/** A marching block is centred on its spot: the front file stands this far ahead of it. */
export const MARCH_FRONT = FILE_DX;

/** Where figure `i` of a block stands from the spot, before mirroring for the way it faces. */
function slot(i: number): [number, number] {
  const file = Math.floor(i / PER_FILE);
  const [jx, jy] = JITTER[i];
  return [-file * FILE_DX + jx, ROW_SLOT[i % PER_FILE] * ROW_DY + (file % 2) * ROW_DY * 0.5 + jy];
}
const SLOTS = Array.from({ length: MAX_SHOWN }, (_, i) => slot(i));
/** Back rows first, so those in front overlap them. */
const DRAW_ORDER = SLOTS.map((_, i) => i).sort((a, b) => SLOTS[a][1] - SLOTS[b][1]);

/** Screen position of figure `i` of a squad standing at (px, py). */
export function figureAt(sq: Squad, i: number, px: number, py: number): [number, number] {
  const [dx, dy] = SLOTS[i];
  return [px + sq.facing * (sq.front + dx), py + dy];
}

/** The squads standing at tile (x, y), drawn together so their figures overlap in depth. */
export function squadsItem(s: Scene, people: PeopleSprites, x: number, y: number, squads: Squad[], t: number): PlacedItem {
  const p = iso(x, y);
  const gy = p.y - LAND_H;
  return {
    d: x + y + 0.45,
    x,
    px: p.x,
    py: gy,
    fn: () => {
      const zoom = s.cam.zoom * s.dpr;
      for (const i of DRAW_ORDER) {
        for (const sq of squads) {
          if (i >= Math.min(MAX_SHOWN, sq.count)) continue;
          const [fx, fy] = figureAt(sq, i, p.x, gy);
          people.drawSoldier(s.ctx, sq.kind, sq.action, fx, fy, t + i * TIME_SHIFT, zoom, sq.facing);
        }
      }
    },
  };
}

/** Two sides locked in battle at a spot, the hoplites facing `side` (1: right). */
export function clashSquads(hoplites: number, enemies: number, side: 1 | -1): Squad[] {
  return [
    { kind: 'hoplite', count: hoplites, action: 'fight', facing: side, front: -CLASH_GAP },
    { kind: 'raider', count: enemies, action: 'fight', facing: side === 1 ? -1 : 1, front: -CLASH_GAP },
  ];
}

/** Which way, on screen, a move of (vx, vy) tiles goes: null when it barely moves sideways. */
export function screenFacing(vx: number, vy: number): 1 | -1 | null {
  const dx = iso(vx, vy).x;
  if (Math.abs(dx) < 1e-3) return null;
  return dx > 0 ? 1 : -1;
}
