// Where the workers stand at each building, clear of its tools and goods.
import type { BuildingId } from '../game/defs';

/** Offset of the feet from the building's anchor, in pixels. */
type Spot = readonly [number, number];

/**
 * Workers are drawn over the building, so each spot is in front of whatever stands behind it.
 * Spots run back to front, for nearer workers to cover farther ones. The tool is raised on the right.
 */
const SPOTS: Partial<Record<BuildingId, readonly Spot[]>> = {
  woodcutter: [[-19, 7]],
  quarry: [[8, 11]],
  fishery: [[13, 12]],
  garden: [[-15, 8], [-7, 12]],
  orchard: [[-10, 10.5]],
  olivegrove: [[-10, 10.5]],
  fold: [[-20, 9.5]],
  mill: [[8, 9], [1, 13]],
  oilpress: [[-13, 10], [8, 13]],
  winery: [[-19, 8], [0, 13.5]],
  weaver: [[-19, 7.5], [4, 13]],
  sawmill: [[-20, 8], [6, 13.5]],
  kiln: [[-15, 10], [2, 13]],
  harbor: [[6.5, 8.4], [-2, 9.5]],
  mine: [[-23, 7], [-8, 13]],
  papermaker: [[-14, 13], [10, 14]],
  foundry: [[-23, 5], [-11, 11]],
  scriptorium: [[-14, 9.5], [5, 13]],
  school: [[-1, 4.5], [4, 10.5]],
  academy: [[-10, 8.5], [10.5, 8.5], [-3.5, 11.5], [4, 11.5]],
  sanctuary: [[-17, 5]],
  theater: [[-7, 4], [7, 4.5]],
  greatTemple: [[-77, 9], [64, 12], [-57, 19], [44, 22], [-37, 29], [24, 32], [-17, 39], [4, 42]],
  baths: [[1, 12]],
};
/** A row along the front-left edge, for buildings with nothing in the way. */
const FRONT_ROW: readonly Spot[] = [[-12, 9], [-3, 12]];

/** Spots of the first `n` workers of a building; those beyond its last spot stay indoors. */
export function workerSpots(type: BuildingId, n: number) {
  return (SPOTS[type] ?? FRONT_ROW).slice(0, n);
}
