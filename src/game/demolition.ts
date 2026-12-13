// The demolish tool: tearing down buildings for a fee and part of their price back, taking up roads, clearing trees and rocks.
import { isSacred } from './wonder';
import { CLEAR_NODE_YIELD, DEMOLISH_COST, NODES } from './defs';
import type { Game } from './game';
import { tileIndex, type Building } from './types';

export function demolish(game: Game, b: Building): boolean {
  const terms = game.demolishTerms;
  if (isSacred(b)) {
    game.toast('The Great Temple is sacred now: nobody dares to tear it down', 'error');
    return false;
  }
  if (b.type === 'hall' || !payFee(game, terms.fee)) return false;
  game.removeBuilding(b);
  // refund part of what the last one of this type cost
  game.refund(game.costOf(b.type), terms.refund);
  return true;
}

/** Removes a road, a building (not the Agora) or a tree or rock (giving a few resources). Returns what went, if anything did. */
export function clearTile(game: Game, x: number, y: number): 'road' | 'building' | 'node' | null {
  const t = game.tileAt(x, y);
  if (t?.node && game.isActive(x, y)) {
    game.res[NODES[t.node].gives] += CLEAR_NODE_YIELD;
    t.node = null;
    game.cleared.add(tileIndex(x, y));
    game.mapRevision++;
    return 'node';
  }
  if (game.isRoad(x, y)) {
    if (!payFee(game, DEMOLISH_COST.road)) return null;
    game.network.remove(tileIndex(x, y));
    game.mapRevision++;
    return 'road';
  }
  const b = game.buildingAt(x, y);
  return b && demolish(game, b) ? 'building' : null;
}

function payFee(game: Game, gold: number) {
  if (game.res.gold < gold) {
    game.toast(`Demolishing costs ${gold} drachmae`, 'error');
    return false;
  }
  game.res.gold -= gold;
  return true;
}
