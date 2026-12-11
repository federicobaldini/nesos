// The island's land as it grows: its radius at each stage, new land rising, sea channels kept open and stranded buildings refunded.
import { BUILDINGS, RIVAL, STAGES } from './defs';
import type { Game } from './game';

/**
 * Land radius at a stage. The Rising Seabed boon adds a ring, but before the rivals' land meets the player's
 * it stops short of the strip by the borders, which must rise only at RIVAL.borderStage.
 */
export function landRadius(game: Game, stage: number) {
  const base = STAGES[stage].radius;
  const extra = game.boons.extraRadius;
  if (!extra) return base;
  return stage < RIVAL.borderStage ? Math.max(base, Math.min(base + extra, STAGES[RIVAL.borderStage - 1].radius)) : base + extra;
}

/** New land rises (`grow` changes what counts as land): coastal buildings keep a channel to the sea. */
export function growLand(game: Game, grow: () => void) {
  // remember which way each coastal building faces the sea, before new land rises
  const seaward = game.map.seawardDirs(game.buildings.filter((b) => BUILDINGS[b.type].placement === 'coast'));
  grow();
  game.map.digStraightChannels(seaward);
  // harbors whose channel ran into a new lake get it dug on through to the open sea
  openSeaChannels(game);
  game.rivals.refreshBorders();
  game.mapRevision++;
}

export function openSeaChannels(game: Game) {
  const spots = game.buildings.filter((b) => BUILDINGS[b.type].openSea);
  const blocked = (x: number, y: number) => !!game.buildingAt(x, y) || game.isRoad(x, y);
  if (game.map.openChannels(spots, blocked)) game.network.invalidate();
}

/** Safety net: a coastal building that ended up inland, or any building off the island, is packed up with a full refund. */
export function refundStranded(game: Game) {
  const stranded = game.buildings.filter((b) => {
    const def = BUILDINGS[b.type];
    if (!game.isActive(b.x, b.y)) return b.type !== 'hall';
    return def.placement === 'coast' && (!game.isCoast(b.x, b.y) || (def.openSea && !game.touchesSea(b.x, b.y)));
  });
  for (const b of stranded) {
    game.removeBuilding(b);
    game.refund(game.costOf(b.type));
  }
  if (stranded.length) game.toast(`${stranded.length} building(s) ended up inland or off your land and were refunded. Rebuild them on your coast!`);
}
