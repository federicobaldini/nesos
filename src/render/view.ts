// Shared rendering helpers: isometric projection, easing, and the scene state every layer reads.
import type { BuildingId, Tool } from '../game/defs';
import type { Building, Game } from '../game/game';
import { SIZE } from '../game/island';
import { HH, HW } from './art/primitives';

/** Height of the island's land above the sea, in pixels. */
export const LAND_H = 10;

/** Tile coordinates to world pixels (the tile's ground centre at sea level). */
export function iso(x: number, y: number) {
  return { x: (x - y) * HW, y: (x + y) * HH };
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const easeOutBack = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
export const smoothstep = (k: number) => k * k * (3 - 2 * k);

/** Something drawn in the depth-sorted pass: lower `d` (x + y) is further back. */
export interface DrawItem {
  d: number;
  x: number;
  fn: () => void;
}

/** State shared by all render layers for the current frame. */
export interface Scene {
  readonly ctx: CanvasRenderingContext2D;
  readonly game: Game;
  /** Time of the current frame, in seconds. */
  readonly now: number;
  /** Current height of each land tile: it differs from LAND_H while new land rises. */
  readonly lift: Float32Array;
  readonly hover: { x: number; y: number } | null;
  readonly ghost: Tool | null;
  readonly selected: Building | null;
  /** Building types picked out on the map: the rest of the island fades back. */
  readonly highlight: Set<BuildingId>;
  /** Viewport size in CSS pixels and the device pixel ratio. */
  readonly w: number;
  readonly h: number;
  readonly dpr: number;
}

/** Split a tile index into its coordinates. */
export function tileXY(i: number): [number, number] {
  const x = i % SIZE;
  return [x, (i - x) / SIZE];
}
