// A town's buildings by tile, so looking up what stands on one does not search the whole list.
import { SIZE } from './island';
import { footprint, tileIndex, type Building } from './types';

export class BuildingIndex {
  private byTile = new Map<number, Building>();

  add(b: Building) {
    for (const [x, y] of footprint(b.type, b.x, b.y)) this.byTile.set(tileIndex(x, y), b);
  }
  remove(b: Building) {
    for (const [x, y] of footprint(b.type, b.x, b.y)) this.byTile.delete(tileIndex(x, y));
  }
  at(x: number, y: number) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? this.byTile.get(tileIndex(x, y)) : undefined;
  }
}
