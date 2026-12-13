// Procedural archipelago (deterministic from a seed): where the islands sit, which island owns each tile, and each island's land and resources.
import { BUILDINGS, DEFAULT_KIND, ISLAND_KINDS, RIVAL, STAGES, type IslandKind, type IslandKindId, type NodeType } from './defs';

/** The world map: the player's island in the middle and the rival islands around it. */
export const SIZE = 124;
export const CENTER = 62;
/**
 * The noise is sampled as if each island's centre stood at this tile, where the player's was on the first, smaller maps:
 * islands from older saves keep their coast, trees and rocks, with new land around them.
 */
const NOISE_CENTER = 17;
/** Land reaches this far from an island's centre, plus up to COAST_NOISE more where the noise pushes the coast out. */
const ISLAND_RADIUS = 14;
const COAST_NOISE = 7;
/** Toward a neighbouring island the coast reaches up to this much further, in a tongue of land, so the two grow until they meet. */
const REACH_TOWARD = 6;
/** How narrow that tongue is: the power of the cosine of the angle off the line between the two centres. */
const TONGUE_POWER = 6;
/** Beyond this no tile is land, whatever the noise: copper rings stop here. */
const MAX_LAND_DIST = ISLAND_RADIUS + COAST_NOISE + REACH_TOWARD;
/** Islands closer than this, centre to centre, are neighbours that grow toward each other. */
const NEIGHBOUR_RANGE = RIVAL.distance + 4;
/** Borders between islands wander up to this many tiles either side of the halfway line. */
const BORDER_WOBBLE = 3;
/** Land this close to a neighbour's, in tiles, rises only at the stage where the two meet... */
const BORDER_ZONE = 1.5;
/** ...and within this cosine of the line between the two centres, the land out to the border rises by then, so they do meet. */
const CORRIDOR_COS = 0.97;

export type Point = [number, number];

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

export function fbm(x: number, y: number, seed: number): number {
  return (
    valueNoise(x, y, seed) * 0.6 +
    valueNoise(x * 2, y * 2, seed + 17) * 0.3 +
    valueNoise(x * 4, y * 4, seed + 31) * 0.1
  );
}

/** Centres of the islands: the player's first, then the rivals', spread round it. */
export function islandCentres(seed: number): Point[] {
  const base = hash2(seed, 1, 91) * Math.PI * 2;
  const n = RIVAL.colors.length;
  const rivals = Array.from({ length: n }, (_, i): Point => {
    const angle = base + (i * Math.PI * 2) / n + (hash2(seed, i, 93) - 0.5) * 0.5;
    return [Math.round(CENTER + Math.cos(angle) * RIVAL.distance), Math.round(CENTER + Math.sin(angle) * RIVAL.distance)];
  });
  return [[CENTER, CENTER], ...rivals];
}

/** Every tile that is never land: most of the map, so they share one object to save memory. It stands nowhere. */
const SEA: Tile = { x: -1, y: -1, land: false, dist: Infinity, node: null, rnd: 0 };

/** The noise seed of island k (0 = the player's). */
const islandSeed = (seed: number, k: number) => seed + 7919 * k;

/** A tile's stable random value, in its island's noise coordinates. */
const noiseHash = (t: Tile, [cx, cy]: Point, seed: number) => hash2(t.x - cx + NOISE_CENTER, t.y - cy + NOISE_CENTER, seed);

/** What generating one island's tiles needs to know. */
interface IslandSpec {
  /** Index in the archipelago (0 = the player's), its centre and noise seed. */
  k: number;
  centre: Point;
  seed: number;
  neighbours: Point[];
  kind: IslandKind;
  claim: (x: number, y: number) => { owner: number; margin: number };
}

/** Which island a tile belongs to (the nearest, with a wandering border), and how far it lies from the border, in tiles. */
function claim(x: number, y: number, centres: Point[], seed: number) {
  let [best, second, owner] = [Infinity, Infinity, 0];
  centres.forEach(([cx, cy], k) => {
    const score = Math.hypot(x - cx, y - cy) + BORDER_WOBBLE * 2 * (fbm(x / 4, y / 4, seed + 4001 + k) - 0.5);
    if (score < best) [second, best, owner] = [best, score, k];
    else if (score < second) second = score;
  });
  return { owner, margin: (second - best) / 2 };
}

/** How squarely a tile lies toward the nearest neighbouring island, as a cosine (0 when none is that way). */
function towardNeighbour(x: number, y: number, [cx, cy]: Point, neighbours: Point[]) {
  const d = Math.hypot(x - cx, y - cy) || 1;
  let best = 0;
  for (const [nx, ny] of neighbours) {
    const len = Math.hypot(nx - cx, ny - cy);
    best = Math.max(best, ((x - cx) * (nx - cx) + (y - cy) * (ny - cy)) / (d * len));
  }
  return best;
}

/**
 * The land by a border rises late, so neighbours meet only at RIVAL.borderStage;
 * the tongue between them rises by then all the way out, so they meet there for sure.
 */
function borderDist(dist: number, toward: number, margin: number) {
  const meet = RIVAL.borderStage;
  let d = toward > CORRIDOR_COS ? Math.min(dist, STAGES[meet].radius) : dist;
  if (margin < BORDER_ZONE) d = Math.max(d, STAGES[meet - 1].radius + 0.05);
  return d;
}

/** Island k of the archipelago (0 = the player's) over the whole map: land only on its own side of every border. */
export function generateIsland(seed: number, k = 0, kindId: IslandKindId = DEFAULT_KIND): Tile[] {
  const kind = ISLAND_KINDS.find((o) => o.id === kindId)!;
  const centres = islandCentres(seed);
  const centre = centres[k];
  const spec: IslandSpec = {
    k,
    centre,
    seed: islandSeed(seed, k),
    neighbours: centres.filter((c, j) => j !== k && Math.hypot(c[0] - centre[0], c[1] - centre[1]) < NEIGHBOUR_RANGE),
    kind,
    claim: (x, y) => claim(x, y, centres, seed),
  };
  const tiles: Tile[] = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) tiles.push(makeTile(x, y, spec));
  ensureStartingNodes(tiles, spec.seed, centre);
  placeCopper(tiles, spec.seed, centre, kind.copper);
  return tiles;
}

function makeTile(x: number, y: number, { k, centre, seed, neighbours, kind, claim: claimAt }: IslandSpec): Tile {
  const [nx, ny] = [x - centre[0] + NOISE_CENTER, y - centre[1] + NOISE_CENTER];
  const d = Math.hypot(x - centre[0], y - centre[1]);
  const toward = towardNeighbour(x, y, centre, neighbours);
  const reach = ISLAND_RADIUS + fbm(nx / 5, ny / 5, seed) * COAST_NOISE + REACH_TOWARD * Math.max(0, toward) ** TONGUE_POWER;
  const inside = x > 1 && y > 1 && x < SIZE - 2 && y < SIZE - 2;
  const c = inside && d < reach ? claimAt(x, y) : null;
  if (!c || c.owner !== k) return SEA;
  const dist = borderDist(d * (0.8 + 0.4 * fbm(nx / 4 + 50, ny / 4 + 50, seed + 5)), toward, c.margin);
  return { x, y, land: true, dist, node: d >= 1.5 ? naturalNode(nx, ny, seed, kind) : null, rnd: hash2(nx, ny, seed + 77) };
}

/** A tree, rock or bush growing on a land tile, if any. */
function naturalNode(nx: number, ny: number, seed: number, { woods, rocks }: IslandKind): NodeType | null {
  const r = hash2(nx, ny, seed + 3);
  const forest = fbm(nx / 3.5 + 100, ny / 3.5, seed + 9) + woods;
  const rocky = fbm(nx / 3 + 200, ny / 3, seed + 11) + rocks;
  if ((forest > 0.55 && r < 0.6) || r < 0.06) return 'tree';
  if ((rocky > 0.62 && r < 0.5) || r > 0.965) return 'rock';
  if (r > 0.93) return 'bush';
  return null;
}

/** Make sure the first stage always has enough trees, rocks and bushes to get going. */
function ensureStartingNodes(tiles: Tile[], seed: number, centre: Point) {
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
      .filter((t) => !t.node && Math.hypot(t.x - centre[0], t.y - centre[1]) >= 2)
      .sort((a, b) => noiseHash(a, centre, seed + 500 + salt) - noiseHash(b, centre, seed + 500 + salt));
    salt++;
    for (const t of free) {
      if (count >= min) break;
      t.node = type;
      count++;
    }
  }
}

/**
 * Copper veins crop out beyond the first camp, in small clusters so a mine can touch several.
 * Every ring from the one where mines unlock gets a few, so mines can be built right away.
 */
function placeCopper(tiles: Tile[], seed: number, centre: Point, more: number) {
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < SIZE && y < SIZE ? tiles[y * SIZE + x] : undefined);
  const free = (t: Tile | undefined): t is Tile => !!t && t.land && (!t.node || t.node === 'rock');
  // natural outcrops in the hills
  for (const t of tiles) {
    if (!free(t) || t.dist <= STAGES[0].radius) continue;
    if (fbm((t.x - centre[0] + NOISE_CENTER) / 2.5 + 300, (t.y - centre[1] + NOISE_CENTER) / 2.5, seed + 13) + more > 0.64 && noiseHash(t, centre, seed + 15) < 0.5) t.node = 'copper';
  }
  // guarantee a couple of clusters in each later ring
  for (let s = BUILDINGS.mine.stage; s < STAGES.length; s++) {
    const inner = STAGES[s - 1].radius;
    const outer = Math.min(STAGES[s].radius, MAX_LAND_DIST);
    const ring = tiles.filter((t) => t.land && t.dist > inner && t.dist <= outer);
    let count = ring.filter((t) => t.node === 'copper').length;
    const spots = ring
      .filter((t) => free(t) && t.node !== 'rock')
      .sort((a, b) => noiseHash(a, centre, seed + 600 + s) - noiseHash(b, centre, seed + 600 + s));
    for (const t of spots) {
      if (count >= 6) break;
      if (t.node) continue;
      t.node = 'copper';
      count++;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        const n = at(t.x + dx, t.y + dy);
        if (free(n) && !n.node && n.dist > inner) {
          n.node = 'copper';
          count++;
        }
      }
    }
  }
}
