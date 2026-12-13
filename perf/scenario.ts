// Performance scenarios: saves for a fresh camp and for a crowded late-game polis, built with the real game logic.
import { BUILD_ORDER, RESOURCE_IDS, STAGES, TECHS, WONDER } from '../src/game/defs';
import { Game } from '../src/game/game';
import { CENTER, SIZE } from '../src/game/island';
import { idleRaid } from '../src/game/raids';
import type { SaveData } from '../src/game/types';

const SEED = 424242;
/** Seconds simulated before saving, so the population grows and buildings get staffed. */
const WARMUP_SECONDS = 600;
/** A road every few rows and columns; buildings fill the blocks between them. */
const ROAD_SPACING = 3;
/** Seconds until the first raid: longer than any run. */
const NO_RAID = 1e9;
/** Seconds the rival islands grow, by their own economy, before the city is measured: long enough to fill their towns. */
const RIVAL_SECONDS = 2400;
/** Simulation step for growing the rivals, as in the game. */
const STEP = 0.1;

const plenty = () => Object.fromEntries(RESOURCE_IDS.map((r) => [r, 1e7])) as SaveData['res'];

function blankSave(stage: number): SaveData {
  return {
    version: 6,
    seed: SEED,
    stage,
    res: plenty(),
    pop: 0,
    techs: [],
    buildings: [{ type: 'hall', x: CENTER, y: CENTER }],
    // no raiders during a measurement: they would burn buildings and make runs differ
    raid: idleRaid(NO_RAID),
    savedAt: Date.now(),
  };
}

/** A new island: only the Agora. */
export function startSave(): SaveData {
  return blankSave(0);
}

/** Every discovery one town can make: the first of each pair to choose from. */
const ALL_TECHS = TECHS.filter((t, i) => !TECHS.slice(0, i).some((o) => o.twin === t.id)).map((t) => t.id);

/** The whole island built up: every technology, a road grid and buildings of every kind in each block. */
export function citySave(): SaveData {
  const game = new Game({ ...blankSave(STAGES.length - 1), techs: ALL_TECHS });
  layRoads(game);
  raiseTemple(game);
  fillBlocks(game);
  for (const r of RESOURCE_IDS) game.trade.setMode(r, 'sell');
  for (let s = 0; s < RIVAL_SECONDS / STEP; s++) game.rivals.tick(STEP);
  for (let s = 0; s < WARMUP_SECONDS; s++) {
    game.tick(1);
    Object.assign(game.res, plenty());
  }
  return game.toSave();
}

const gridLine = (v: number) => (v - CENTER + SIZE * ROAD_SPACING) % ROAD_SPACING === 0;

function layRoads(game: Game) {
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const onGrid = gridLine(x) || gridLine(y);
      if (!onGrid || game.isCoast(x, y)) continue;
      if (game.tileAt(x, y)?.node) game.clearTile(x, y);
      game.placeRoad(x, y, true);
    }
}

/** The finished Great Temple, in the block beside the Agora. */
function raiseTemple(game: Game) {
  const at = CENTER + ROAD_SPACING / 2;
  for (let y = at - 1; y <= at + 1; y++) for (let x = at - 1; x <= at + 1; x++) if (game.tileAt(x, y)?.node) game.clearTile(x, y);
  game.addBuilding('greatTemple', at, at, { wonder: { phase: WONDER.phases.length, left: 0 } });
}

/** Every free tile gets the next building type that may stand there, cycling through the build menu. */
function fillBlocks(game: Game) {
  let next = 0;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      for (let k = 0; k < BUILD_ORDER.length; k++) {
        const type = BUILD_ORDER[(next + k) % BUILD_ORDER.length];
        if (game.placementError(type, x, y)) continue;
        game.place(type, x, y);
        next = (next + k + 1) % BUILD_ORDER.length;
        break;
      }
    }
}
