// Work by hand: what a click on a tree, rock or bush, or on one of the player's buildings, yields.
import { BUILDINGS, NODES, type ResourceId } from './defs';
import type { Game } from './game';
import { costEntries, type Building } from './types';

export interface Handwork {
  res: ResourceId;
  amount: number;
}

/** Gathers from the node on a tile: now and then a lucky find. */
export function gatherNode(game: Game, x: number, y: number): Handwork | null {
  const t = game.tileAt(x, y);
  if (!t?.node || !game.isActive(x, y)) return null;
  const res = NODES[t.node].gives;
  const amount = game.boons.clickAmount(game.bonuses.clickPower);
  game.res[res] += amount;
  return { res, amount };
}

/**
 * Works a building by hand: its good, as much as a click gathers, using up its inputs in the same
 * proportion as its workers do, so a click can speed a workshop up but never makes goods from nothing.
 * No lucky finds here: a hundredfold batch would need a hundredfold inputs.
 */
export function workBuilding(game: Game, b: Building): Handwork | null {
  const def = BUILDINGS[b.type];
  const [out] = costEntries(def.produces ?? {});
  if (!out) return null;
  const [res, rate] = out;
  const amount = game.bonuses.clickPower;
  const inputs = costEntries(def.consumes ?? {}).map(([r, n]) => [r, (n * amount) / rate] as const);
  if (inputs.some(([r, n]) => game.res[r] < n)) return null;
  for (const [r, n] of inputs) game.res[r] -= n;
  game.res[res] += amount;
  return { res, amount };
}
