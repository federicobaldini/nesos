// Shared rendering helpers: isometric projection, easing, and the scene state every layer reads.
import type { BuildingId, Tool } from '../game/defs';
import type { Game } from '../game/game';
import type { Building } from '../game/types';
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

/** Whether a point is on screen, allowing `above` and `below` pixels for what is drawn around it. */
export function inView(s: Scene, x: number, y: number, above: number, below: number, side = above) {
  const v = s.view;
  return x > v.x0 - side && x < v.x1 + side && y > v.y0 - below && y < v.y1 + above;
}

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
  readonly cam: { readonly x: number; readonly y: number; readonly zoom: number };
  /** Time of the current frame, in seconds of play: for the sea, the cursor and answers to a click, the same at any game speed. */
  readonly now: number;
  /** Time lived by the island, in seconds at the game's speed: for people, buildings and boats. */
  readonly islandNow: number;
  /** Seconds of play the simulation has not stepped through yet: things it moves are drawn this far ahead, so they glide between its steps. */
  readonly lag: number;
  /** Current height of each land tile: it differs from LAND_H while new land rises. */
  readonly lift: Float32Array;
  readonly hover: { x: number; y: number } | null;
  readonly ghost: Tool | null;
  readonly selected: Building | null;
  /** Building types picked out on the map: the rest of the island fades back. */
  readonly highlight: Set<BuildingId>;
  /** The happiness view is on: cottages marked with their happiness, what has no part in it faded back. */
  readonly moodView: boolean;
  /** The visible part of the world this frame, in world pixels. */
  readonly view: { x0: number; y0: number; x1: number; y1: number };
  /** Viewport size in CSS pixels and the device pixel ratio. */
  readonly w: number;
  readonly h: number;
  readonly dpr: number;
}

