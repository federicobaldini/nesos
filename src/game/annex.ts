// Annexing a conquered rival island: its land, roads and buildings become part of the player's island.
import { STAGES } from './defs';
import type { Game } from './game';
import type { Rival } from './rivals';
import { costEntries, tileIndex } from './types';

/**
 * The rival's land becomes the player's: what has risen already at once, the rest as the player's island
 * reaches the stage at which it would have risen for the rival.
 */
export function annexLand(game: Game, r: Rival) {
  for (const t of r.tiles) {
    const tile = game.tiles[tileIndex(t.x, t.y)];
    Object.assign(tile, { land: true, dist: STAGES[t.from].radius, node: t.node });
  }
}

/** Takes over a conquered rival: its land, its roads and buildings, its agora among them, and what it had in store. */
export function annex(game: Game, r: Rival) {
  const buildings = [...r.buildings()];
  const roads = [...r.roads()];
  r.annex();
  annexLand(game, r);
  for (const i of roads) {
    game.tiles[i].node = null;
    game.network.add(i);
  }
  for (const b of buildings) {
    game.tiles[tileIndex(b.x, b.y)].node = null;
    game.addBuilding(b.type, b.x, b.y, { annexed: true });
  }
  for (const [res, v] of costEntries(r.town.res)) game.res[res] += v;
  game.landChanged();
}
