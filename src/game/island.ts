// Procedural island generation (deterministic from a seed).
import { STAGES, type NodeType } from './defs';

export const SIZE = 34;
export const CENTER = 17;

export interface Tile {
  x: number;
  y: number;
  land: boolean;
  /** Noise-perturbed distance from the center, used to decide which stage unlocks the tile. */
  dist: number;
  node: NodeType | null;
  /** Stable random value for visual variation. */
  rnd: number;
}

export function hash2(x: number, y: number, seed: number): number {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  const top = a + (b - a) * sx;
  const bottom = c + (d - c) * sx;
  return top + (bottom - top) * sy;
}

function fbm(x: number, y: number, seed: number): number {
  return (
    valueNoise(x, y, seed) * 0.6 +
    valueNoise(x * 2, y * 2, seed + 17) * 0.3 +
    valueNoise(x * 4, y * 4, seed + 31) * 0.1
  );
}

export function generateIsland(seed: number): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const d = Math.hypot(x - CENTER, y - CENTER);
      const n = fbm(x / 5, y / 5, seed);
      const inside = x > 1 && y > 1 && x < SIZE - 2 && y < SIZE - 2;
      const land = inside && d < 10 + n * 5;
      const dist = d * (0.8 + 0.4 * fbm(x / 4 + 50, y / 4 + 50, seed + 5));
      let node: NodeType | null = null;
      if (land && d >= 1.5) {
        const r = hash2(x, y, seed + 3);
        const forest = fbm(x / 3.5 + 100, y / 3.5, seed + 9);
        const rocky = fbm(x / 3 + 200, y / 3, seed + 11);
        if ((forest > 0.55 && r < 0.6) || r < 0.06) node = 'tree';
        else if ((rocky > 0.62 && r < 0.5) || r > 0.965) node = 'rock';
        else if (r > 0.93) node = 'bush';
      }
      tiles.push({ x, y, land, dist, node, rnd: hash2(x, y, seed + 77) });
    }
  }
  ensureStartingNodes(tiles, seed);
  return tiles;
}

/** Make sure the first stage always has enough trees, rocks and bushes to get going. */
function ensureStartingNodes(tiles: Tile[], seed: number) {
  const r0 = STAGES[0].radius;
  const start = tiles.filter((t) => t.land && t.dist <= r0);
  const want: [NodeType, number][] = [
    ['tree', 6],
    ['rock', 4],
    ['bush', 2],
  ];
  let salt = 0;
  for (const [type, min] of want) {
    let count = start.filter((t) => t.node === type).length;
    const free = start
      .filter((t) => !t.node && Math.hypot(t.x - CENTER, t.y - CENTER) >= 2)
      .sort((a, b) => hash2(a.x, a.y, seed + 500 + salt) - hash2(b.x, b.y, seed + 500 + salt));
    salt++;
    for (const t of free) {
      if (count >= min) break;
      t.node = type;
      count++;
    }
  }
}
