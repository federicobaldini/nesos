// Where the squads of a siege go: the nearest enemy, and the building each squad of hoplites takes on next.
import { BUILDINGS, type AttackKind } from './defs';
import type { RivalBuilding } from './rivals';
import { tileIndex } from './types';

/** Raiders go for stores first: a store counts as this many tiles nearer than it is. */
const STORE_PULL = 4;

/** The squad of `list` nearest (x, y). */
export function nearest<T extends { x: number; y: number }>(list: readonly T[], x: number, y: number): T | null {
  let best: T | null = null;
  let bestDist = Infinity;
  for (const q of list) {
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < bestDist) [best, bestDist] = [q, d];
  }
  return best;
}

/**
 * The next building for a squad at (x, y) to plunder or burn: the nearest one no other squad has taken on
 * (never the agora), stores first when plundering, so the squads spread out through the town.
 */
export function chooseGoal(town: readonly RivalBuilding[], taken: ReadonlySet<number | null>, x: number, y: number, kind: AttackKind): RivalBuilding | null {
  let best: RivalBuilding | null = null;
  let bestScore = Infinity;
  for (const b of town) {
    if (b.type === 'hall' || taken.has(tileIndex(b.x, b.y))) continue;
    const pull = kind === 'raid' && (BUILDINGS[b.type].depot || b.type === 'harbor') ? STORE_PULL : 0;
    const score = Math.hypot(b.x - x, b.y - y) - pull;
    if (score < bestScore) [best, bestScore] = [b, score];
  }
  return best;
}
