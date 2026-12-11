// Boons that reward where buildings stand (right angles, mirror twins, road loops, owls in the olive groves), worked out once per map change.
import { BOON, type BoonId } from './defs';
import type { Game } from './game';
import { CENTER } from './island';
import { DIRS4, tileCoords, tileIndex, type Building } from './types';

/** Output multiplier from the layout boons for each building id that gets one. */
export function layoutBonuses(game: Game, has: (id: BoonId) => boolean): Map<number, number> {
  const out = new Map<number, number>();
  const boost = (b: Building, m: number) => out.set(b.id, (out.get(b.id) ?? 1) * m);
  const at = new Map<number, Building>();
  for (const b of game.buildings) at.set(tileIndex(b.x, b.y), b);
  const twin = (b: Building, x: number, y: number) => {
    const o = game.inBounds(x, y) ? at.get(tileIndex(x, y)) : undefined;
    return o && o !== b && o.type === b.type ? o : undefined;
  };
  if (has('triangle')) for (const b of rightAngles(game.buildings, twin)) boost(b, BOON.triangleMult);
  if (has('mirror')) for (const b of game.buildings) if (twin(b, 2 * CENTER - b.x, 2 * CENTER - b.y)) boost(b, BOON.mirrorMult);
  if (has('labyrinth')) {
    const loop = loopTiles(game.roads);
    for (const b of game.buildings) if (DIRS4.some(([dx, dy]) => loop.has(tileIndex(b.x + dx, b.y + dy)))) boost(b, BOON.labyrinthMult);
  }
  if (has('owl')) for (const b of game.buildings) if (b.type === 'school' || b.type === 'academy') boost(b, 1 + owlBonus(game, b));
  return out;
}

/** Buildings in an L of three of a kind: the corner has a twin beside it and one above or below; all three count. */
function rightAngles(buildings: Building[], twin: (b: Building, x: number, y: number) => Building | undefined) {
  const found = new Set<Building>();
  for (const b of buildings) {
    const side = twin(b, b.x + 1, b.y) ?? twin(b, b.x - 1, b.y);
    const end = twin(b, b.x, b.y + 1) ?? twin(b, b.x, b.y - 1);
    if (!side || !end) continue;
    found.add(b).add(side).add(end);
  }
  return found;
}

function owlBonus(game: Game, b: Building) {
  const r = BOON.owl.radius;
  const groves = game.buildings.filter((o) => o.type === 'olivegrove' && Math.abs(o.x - b.x) <= r && Math.abs(o.y - b.y) <= r).length;
  return Math.min(BOON.owl.max, groves * BOON.owl.per);
}

/** Road tiles that lie on a closed loop: those with a road edge that is not a bridge of the road network (Tarjan's bridge search). */
function loopTiles(roads: ReadonlySet<number>) {
  const order = new Map<number, number>();
  const low = new Map<number, number>();
  const onLoop = new Set<number>();
  let counter = 0;
  const neighbours = (i: number) => {
    const [x, y] = tileCoords(i);
    return DIRS4.map(([dx, dy]) => tileIndex(x + dx, y + dy)).filter((j) => roads.has(j));
  };
  const visit = (i: number, parent: number) => {
    order.set(i, counter);
    low.set(i, counter++);
    for (const j of neighbours(i)) {
      if (j === parent) continue;
      if (order.has(j)) {
        low.set(i, Math.min(low.get(i)!, order.get(j)!));
        continue;
      }
      visit(j, i);
      low.set(i, Math.min(low.get(i)!, low.get(j)!));
      // the edge i-j is no bridge: both ends are on a loop
      if (low.get(j)! <= order.get(i)!) onLoop.add(i).add(j);
    }
  };
  for (const i of roads) if (!order.has(i)) visit(i, -1);
  return onLoop;
}
