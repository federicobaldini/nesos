// The island's shape for the current stage: which tiles are land, coast, open sea or lake, and the sea channels kept open for coastal buildings.
import type { NodeType } from './defs';
import { CENTER, SIZE, type Tile } from './island';
import { DIRS4, tileCoords, tileIndex } from './types';

/** A coastal building's position, for keeping its water open. */
type Spot = { x: number; y: number };

export class IslandMap {
  /** Tiles kept as sea so coastal buildings stay on the water after the island grows. */
  readonly inlets = new Set<number>();
  /** Tiles covered by a rival island's land: neither the player's land nor water. */
  private foreign = new Set<number>();
  private active = new Uint8Array(SIZE * SIZE);
  private coast = new Uint8Array(SIZE * SIZE);
  /** Water linked to the open sea (lakes left inside the island are not). */
  private sea = new Uint8Array(SIZE * SIZE);

  constructor(
    readonly tiles: Tile[],
    private stage: () => number,
    /** Land radius at a stage, boons included. */
    private radius: (stage: number) => number,
  ) {}

  inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
  }
  tileAt(x: number, y: number): Tile | undefined {
    return this.inBounds(x, y) ? this.tiles[tileIndex(x, y)] : undefined;
  }
  /** Whether a tile is land at the given stage. */
  activeFor(stage: number, x: number, y: number) {
    const t = this.tileAt(x, y);
    return !!t && t.land && t.dist <= this.radius(stage) && !this.inlets.has(tileIndex(x, y));
  }
  isActive(x: number, y: number) {
    return this.inBounds(x, y) && this.active[tileIndex(x, y)] === 1;
  }
  setForeign(tiles: number[]) {
    this.foreign = new Set(tiles);
  }
  isForeign(x: number, y: number) {
    return this.inBounds(x, y) && this.foreign.has(tileIndex(x, y));
  }
  /** Active land touching water: shown as sand. */
  isCoast(x: number, y: number) {
    return this.inBounds(x, y) && this.coast[tileIndex(x, y)] === 1;
  }
  /** Land tile next to water linked to the open sea. */
  touchesSea(x: number, y: number) {
    return DIRS4.some(([dx, dy]) => this.inBounds(x + dx, y + dy) && this.sea[tileIndex(x + dx, y + dy)]);
  }
  /** Direction of an adjacent water tile, if any (used to draw boats). Open sea comes first. */
  waterDir(x: number, y: number): [number, number] | null {
    let lake: [number, number] | null = null;
    for (const [dx, dy] of DIRS4) {
      if (this.isActive(x + dx, y + dy) || this.isForeign(x + dx, y + dy)) continue;
      if (this.inBounds(x + dx, y + dy) && !this.sea[tileIndex(x + dx, y + dy)]) lake ??= [dx, dy];
      else return [dx, dy];
    }
    return lake;
  }
  /** Nodes of a type in the 8 tiles around (x, y). */
  adjacentNodes(x: number, y: number, type: NodeType) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.isActive(x + dx, y + dy) && this.tileAt(x + dx, y + dy)!.node === type) n++;
    return n;
  }

  refresh() {
    const stage = this.stage();
    const water = (x: number, y: number) => !this.isActive(x, y) && !this.isForeign(x, y);
    for (let i = 0; i < this.active.length; i++) this.active[i] = Number(this.activeFor(stage, ...tileCoords(i)));
    for (let i = 0; i < this.coast.length; i++) {
      const [x, y] = tileCoords(i);
      this.coast[i] = Number(this.isActive(x, y) && DIRS4.some(([dx, dy]) => water(x + dx, y + dy)));
    }
    this.floodSea();
  }

  /** Flood the sea in from the map edge; enclosed water left over is a lake. */
  private floodSea() {
    this.sea.fill(0);
    const queue: number[] = [];
    for (let i = 0; i < this.sea.length; i++) {
      const [x, y] = tileCoords(i);
      const edge = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
      if (!edge || this.active[i] || this.foreign.has(i)) continue;
      this.sea[i] = 1;
      queue.push(i);
    }
    while (queue.length) {
      const [x, y] = tileCoords(queue.pop()!);
      for (const [dx, dy] of DIRS4) {
        const j = tileIndex(x + dx, y + dy);
        if (!this.inBounds(x + dx, y + dy) || this.sea[j] || this.active[j] || this.foreign.has(j)) continue;
        this.sea[j] = 1;
        queue.push(j);
      }
    }
  }

  /** For each coastal building, the water side facing most away from the island centre. */
  seawardDirs(spots: Spot[]) {
    const out = new Map<Spot, [number, number]>();
    for (const b of spots) {
      let best: [number, number] | null = null;
      let bestDot = -Infinity;
      for (const [dx, dy] of DIRS4) {
        if (this.isActive(b.x + dx, b.y + dy) || this.isForeign(b.x + dx, b.y + dy)) continue;
        const dot = dx * (b.x - CENTER) + dy * (b.y - CENTER);
        if (dot > bestDot) [best, bestDot] = [[dx, dy], dot];
      }
      if (best) out.set(b, best);
    }
    return out;
  }

  /** After the island grows, keep sea open straight ahead of each coastal building out to the new shoreline. */
  digStraightChannels(seaward: Map<Spot, [number, number]>) {
    for (const [b, [dx, dy]] of seaward) {
      let x = b.x + dx;
      let y = b.y + dy;
      while (this.activeFor(this.stage(), x, y)) {
        this.inlets.add(tileIndex(x, y));
        x += dx;
        y += dy;
      }
    }
    this.refresh();
  }

  /**
   * Dig a channel from every open-sea building cut off from the sea, along the path
   * that turns the least land into water (lakes on the way are crossed for free).
   * `blocked` tiles (buildings, roads) are never dug. Returns whether anything changed.
   */
  openChannels(spots: Spot[], blocked: (x: number, y: number) => boolean) {
    let dug = false;
    for (const b of spots) {
      if (!this.isCoast(b.x, b.y) || this.touchesSea(b.x, b.y)) continue;
      const path = this.cheapestPathToSea(b, blocked);
      if (!path) continue;
      for (const i of path) if (this.active[i]) this.inlets.add(i);
      dug = true;
      this.refresh();
    }
    return dug;
  }

  /** 0-1 breadth-first search: land costs 1, water 0. Returns the tiles between the building and the sea. */
  private cheapestPathToSea(b: Spot, blocked: (x: number, y: number) => boolean): number[] | null {
    const start = tileIndex(b.x, b.y);
    const cost = new Map<number, number>([[start, 0]]);
    const prev = new Map<number, number>();
    const deque = [start];
    let end = -1;
    while (deque.length) {
      const i = deque.shift()!;
      if (this.sea[i]) {
        end = i;
        break;
      }
      const [x, y] = tileCoords(i);
      for (const [dx, dy] of DIRS4) {
        const [nx, ny] = [x + dx, y + dy];
        if (!this.inBounds(nx, ny) || blocked(nx, ny) || this.isForeign(nx, ny)) continue;
        const j = tileIndex(nx, ny);
        const step = this.active[j] ? 1 : 0;
        const c = cost.get(i)! + step;
        if (c >= (cost.get(j) ?? Infinity)) continue;
        cost.set(j, c);
        prev.set(j, i);
        if (step) deque.push(j);
        else deque.unshift(j);
      }
    }
    if (end < 0) return null;
    const path: number[] = [];
    for (let i = prev.get(end); i !== undefined && i !== start; i = prev.get(i)) path.push(i);
    return path;
  }
}
