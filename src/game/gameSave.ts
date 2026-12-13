// Saving the game state to a SaveData object, and restoring a game from one.
import { STAGES } from './defs';
import { annex, annexLand } from './annex';
import type { Game } from './game';
import { openSeaChannels, refundStranded } from './landGrowth';
import { footprint, tileCoords, tileIndex, type SaveData } from './types';

export function loadGame(game: Game, save: SaveData) {
  game.stage = Math.min(save.stage, STAGES.length - 1);
  Object.assign(game.res, save.res);
  game.trade.load(save.trade, save.sell);
  game.pop = save.pop;
  for (const id of save.techs ?? []) game.techs.add(id);
  game.boons.load(save.boons);
  for (const i of save.inlets ?? []) game.map.inlets.add(i);
  game.raids.load(save.raid);
  const tributaries = game.rivals.load(save.rivals);
  for (const r of game.rivals.list) if (r.annexed) annexLand(game, r);
  game.tribute.current = save.tribute ?? null;
  game.feasts.load(save.feast);
  game.requests.load(save.requests);
  game.victory.load(save.victory);
  game.feats.load(save.feats);
  game.expeditions.load(save.expedition, save.hopliteRest);
  game.map.setForeign(game.rivals.foreignTiles());
  game.map.refresh();
  for (const b of save.buildings) game.addBuilding(b.type, b.x, b.y, b);
  for (const i of save.roads ?? []) game.network.add(i);
  for (const r of tributaries) annex(game, r);
  for (const i of save.cleared ?? []) {
    game.cleared.add(i);
    game.tiles[i].node = null;
  }
  // nodes added to the island generator after this save was made never sit under buildings or roads
  for (const b of game.buildings) for (const [x, y] of footprint(b.type, b.x, b.y)) game.tiles[tileIndex(x, y)].node = null;
  for (const i of game.roads) game.tiles[i].node = null;
  // saves from before lakes were told apart may have harbors facing one
  openSeaChannels(game);
  // saves from before the rival islands grew to meet it may have buildings and roads on what is now a rival's side of the border
  refundStranded(game);
  for (const i of game.roads) if (!game.isActive(...tileCoords(i))) game.network.remove(i);
}

export function saveGame(game: Game): SaveData {
  return {
    version: 6,
    seed: game.seed,
    kind: game.kind,
    mode: game.mode,
    stage: game.stage,
    res: { ...game.res },
    trade: game.trade.toSave(),
    pop: game.pop,
    techs: [...game.techs],
    boons: game.boons.toSave(),
    buildings: game.buildings.map((b) => ({ type: b.type, x: b.x, y: b.y, ...(b.paused ? { paused: true } : {}), ...(b.annexed ? { annexed: true } : {}), ...(b.wonder ? { wonder: { ...b.wonder } } : {}) })),
    roads: [...game.roads],
    cleared: [...game.cleared],
    inlets: [...game.map.inlets],
    raid: game.raids.toSave(),
    rivals: game.rivals.toSave(),
    ...(game.tribute.current ? { tribute: { ...game.tribute.current } } : {}),
    ...(game.expeditions.current ? { expedition: game.expeditions.toSave() } : {}),
    ...(game.expeditions.rest ? { hopliteRest: { ...game.expeditions.rest } } : {}),
    feast: game.feasts.toSave(),
    requests: game.requests.toSave(),
    victory: game.victory.toSave(),
    feats: game.feats.toSave(),
    savedAt: Date.now(),
  };
}
