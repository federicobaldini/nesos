// Road network: which roads link to an Agora (the player's own, or that of an annexed island), how far each road tile is from a depot, and carrier routes.
import { BUILDINGS, type BuildingId } from './defs';
import { SIZE } from './island';
import { DIRS4, doorsteps, tileCoords, tileIndex, type Building } from './types';

/** What the road network needs to know about the rest of the game. */
export interface RoadWorld {
  readonly buildings: Building[];
  buildingAt(x: number, y: number): Building | undefined;
}

/** Longest path followed back to a depot, as a guard against loops. */
const MAX_PATH = 400;

export class RoadNetwork {
  /** Tile indices covered by road. */
  readonly tiles = new Set<number>();
  /** Road tiles linked to the Agora (recomputed lazily). */
  private connected = new Set<number>();
  /** Whether a tile touches an Agora or a linked road, for those asked about since the last change. */
  private linked = new Map<number, boolean>();
  private dirty = true;
  /** Road tile -> road tiles to the nearest depot, and the next tile on the way there. */
  private haulDist = new Map<number, number>();
  private haulNext = new Map<number, number>();
  /** Ids of the depots the haul distances were worked out for; null when roads or buildings changed since. */
  private haulDepots: number[] | null = null;

  constructor(private world: RoadWorld) {}

  add(i: number) {
    this.tiles.add(i);
    this.invalidate();
  }
  remove(i: number) {
    this.tiles.delete(i);
    this.invalidate();
  }
  /** Roads, buildings or land changed: links and haul distances are worked out again when next needed. */
  invalidate() {
    this.dirty = true;
    this.haulDepots = null;
  }

  isRoad(x: number, y: number) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE && this.tiles.has(tileIndex(x, y));
  }
  isConnected(x: number, y: number) {
    if (this.dirty) this.refreshConnected();
    return this.connected.has(tileIndex(x, y));
  }
  /** A building works only if it touches an Agora or a road linked to one. */
  isLinked(b: { x: number; y: number; type: BuildingId }) {
    if (b.type === 'hall') return true;
    if (this.dirty) this.refreshConnected();
    const i = tileIndex(b.x, b.y);
    let linked = this.linked.get(i);
    if (linked === undefined) {
      linked = doorsteps(b.type, b.x, b.y).some(([x, y]) => this.world.buildingAt(x, y)?.type === 'hall' || this.isConnected(x, y));
      this.linked.set(i, linked);
    }
    return linked;
  }
  isDepot(b: Building) {
    return !!BUILDINGS[b.type].depot && (b.type === 'hall' || (b.status === 'ok' && b.assigned > 0));
  }
  /** Road tiles from this road tile to the nearest depot (undefined = not reachable). */
  depotDistAt(i: number) {
    return this.haulDist.get(i);
  }

  private halls() {
    return this.world.buildings.filter((b) => b.type === 'hall');
  }

  /** Flood-fill the road network outward from every Agora. */
  private refreshConnected() {
    this.dirty = false;
    this.connected.clear();
    this.linked.clear();
    const queue: number[] = [];
    const visit = (x: number, y: number) => {
      const i = tileIndex(x, y);
      if (!this.isRoad(x, y) || this.connected.has(i)) return;
      this.connected.add(i);
      queue.push(i);
    };
    for (const h of this.halls()) for (const [dx, dy] of DIRS4) visit(h.x + dx, h.y + dy);
    while (queue.length) {
      const [x, y] = tileCoords(queue.pop()!);
      for (const [dx, dy] of DIRS4) visit(x + dx, y + dy);
    }
  }

  /** Keeps the haul distances up to date: they change only with the roads, the buildings and which depots are working. */
  refreshHaul() {
    const depots = this.world.buildings.filter((b) => this.isDepot(b));
    const known = this.haulDepots;
    if (known?.length === depots.length && depots.every((d, i) => d.id === known[i])) return;
    this.measureHaul(depots);
    this.haulDepots = depots.map((d) => d.id);
  }

  /** Breadth-first search over the linked roads outward from every working depot; updates each building's haul distance. */
  private measureHaul(depots: Building[]) {
    this.haulDist.clear();
    this.haulNext.clear();
    const queue: number[] = [];
    const visit = (x: number, y: number, from: number, dist: number) => {
      const i = tileIndex(x, y);
      if (!this.isConnected(x, y) || this.haulDist.has(i)) return;
      this.haulDist.set(i, dist);
      this.haulNext.set(i, from);
      queue.push(i);
    };
    for (const d of depots) for (const [dx, dy] of DIRS4) visit(d.x + dx, d.y + dy, tileIndex(d.x, d.y), 1);
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      const [x, y] = tileCoords(i);
      for (const [dx, dy] of DIRS4) visit(x + dx, y + dy, i, this.haulDist.get(i)! + 1);
    }
    for (const b of this.world.buildings) b.haul = this.haulOf(b);
  }

  /** Road tiles from a building to its nearest depot: 0 next to one, -1 if none is reachable. */
  private haulOf(b: Building) {
    if (this.isDepot(b)) return 0;
    let haul = -1;
    for (const [dx, dy] of DIRS4) {
      const n = this.world.buildingAt(b.x + dx, b.y + dy);
      if (n && this.isDepot(n)) haul = 0;
      const d = this.haulDist.get(tileIndex(b.x + dx, b.y + dy));
      if (d !== undefined && (haul < 0 || d < haul)) haul = d;
    }
    return haul;
  }

  /** Tiles a carrier walks from building `b` to its depot (the last one is the depot itself). */
  haulPath(b: Building): number[] {
    let best = -1;
    let bestD = Infinity;
    for (const [dx, dy] of DIRS4) {
      const i = tileIndex(b.x + dx, b.y + dy);
      const n = this.world.buildingAt(b.x + dx, b.y + dy);
      if (n && this.isDepot(n)) return [i];
      const d = this.haulDist.get(i);
      if (d !== undefined && d < bestD) [best, bestD] = [i, d];
    }
    const path: number[] = [];
    for (let i = best, guard = 0; i >= 0 && guard < MAX_PATH; guard++) {
      path.push(i);
      const next = this.haulNext.get(i);
      if (next === undefined) break;
      if (!this.tiles.has(next)) {
        path.push(next);
        break;
      }
      i = next;
    }
    return path;
  }

  /** Shortest road route between two linked buildings: their tiles and the road tiles in between. */
  roadPath(a: Building, b: Building): number[] | null {
    const ai = tileIndex(a.x, a.y);
    const bi = tileIndex(b.x, b.y);
    if (DIRS4.some(([dx, dy]) => a.x + dx === b.x && a.y + dy === b.y)) return [ai, bi];
    const goal = new Set<number>();
    for (const [dx, dy] of DIRS4) if (this.isConnected(b.x + dx, b.y + dy)) goal.add(tileIndex(b.x + dx, b.y + dy));
    const prev = new Map<number, number>();
    const queue: number[] = [];
    const visit = (x: number, y: number, from: number) => {
      const j = tileIndex(x, y);
      if (prev.has(j) || !this.isConnected(x, y)) return;
      prev.set(j, from);
      queue.push(j);
    };
    for (const [dx, dy] of DIRS4) visit(a.x + dx, a.y + dy, -1);
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      if (goal.has(i)) {
        const path = [bi];
        for (let j = i; j !== -1; j = prev.get(j)!) path.push(j);
        path.push(ai);
        return path.reverse();
      }
      const [x, y] = tileCoords(i);
      for (const [dx, dy] of DIRS4) visit(x + dx, y + dy, i);
    }
    return null;
  }
}
