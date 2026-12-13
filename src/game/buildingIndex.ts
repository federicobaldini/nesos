// A town's buildings by tile, so looking up what stands on one does not search the whole list.
import { SIZE } from './island';
import { tileIndex, type Building } from './types';

export class BuildingIndex {
  private byTile = new Map<number, Building>();

  add(b: Building) {
    this.byTile.set(tileIndex(b.x, b.y), b);
  }
  remove(b: Building) {
    this.byTile.delete(tileIndex(b.x, b.y));
  }
  at(x: number, y: number) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? this.byTile.get(tileIndex(x, y)) : undefined;
  }
}
