// Where attackers come ashore: beaches facing the rival's harbor, or crossings of a land border.
import type { Game } from './game';
import { CENTER } from './island';
import type { Rival } from './rivals';

export type Site = [x: number, y: number, dx: number, dy: number];

/** Up to `n` places where a rival's army crosses the border, nearest the line between the two islands' centres first, spread out. */
export function crossings(rival: Rival, n: number): Site[] {
  const [ux, uy] = rival.towardPlayer;
  const across = (e: { x: number; y: number }) => Math.abs(-(e.x - rival.x) * uy + (e.y - rival.y) * ux);
  const edges = [...rival.border].sort((a, b) => across(a) - across(b));
  return spread(edges.map((e) => [e.x, e.y, e.dx, e.dy] as Site), n, true);
}

/** Beaches this far around from the rival's bearing, at most, are within its ships' reach (cosine of the angle). */
const FACING_RIVAL = 0.35;

/**
 * Up to `n` beaches facing the open sea on the rival's side of the island, spread out:
 * each one as far as possible from those already chosen.
 */
export function landingSites(game: Game, n: number, rival: Rival): Site[] {
  const all: Site[] = [];
  for (const t of game.tiles) {
    if (!game.isCoast(t.x, t.y) || !game.touchesSea(t.x, t.y)) continue;
    const dir = game.waterDir(t.x, t.y);
    // the ship must come in from open water, away from the island's middle
    if (dir && dir[0] * (t.x - CENTER) + dir[1] * (t.y - CENTER) > 0) all.push([t.x, t.y, dir[0], dir[1]]);
  }
  const [ux, uy] = rival.towardPlayer;
  const facing = all.filter(([x, y]) => -(ux * (x - CENTER) + uy * (y - CENTER)) > FACING_RIVAL * Math.hypot(x - CENTER, y - CENTER));
  // the rival's harbor faces off to one side of the line between the islands: its ships keep to that side
  const side = facing.filter(([x, y]) => -(x - rival.x) * uy + (y - rival.y) * ux >= 0);
  return spread(side.length ? side : facing.length ? facing : all, n, false);
}

/** Up to `n` of the spots, each as far as possible from those already chosen; the first at random, or the first in the list. */
function spread(spots: Site[], n: number, fromFirst: boolean) {
  if (!spots.length) return [];
  const chosen = [fromFirst ? spots[0] : spots[Math.floor(Math.random() * spots.length)]];
  while (chosen.length < Math.min(n, spots.length)) {
    const gap = (b: number[]) => Math.min(...chosen.map((c) => (c[0] - b[0]) ** 2 + (c[1] - b[1]) ** 2));
    chosen.push(spots.reduce((best, b) => (gap(b) > gap(best) ? b : best)));
  }
  return chosen;
}
