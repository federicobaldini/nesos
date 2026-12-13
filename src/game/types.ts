// Shared simulation types and small helpers: buildings, save format, events, resource maps and tile directions.
import { BUILDINGS, RESOURCE_IDS, type BuildingDef, type BuildingId, type Cost, type FeatId, type GameModeId, type IslandKindId, type ResourceId } from './defs';
import { CENTER, SIZE } from './island';
import type { BoonSave } from './boons';
import type { FeastSave } from './feasts';
import type { FeatSave } from './feats';
import type { RaidState } from './raids';
import type { Expedition, HopliteRest } from './expeditions';
import type { RequestSave } from './requests';
import type { RivalSave } from './rivals';
import type { TradeSave } from './trade';
import type { TributeSave } from './tribute';
import type { VictoryRecord, VictorySave } from './victory';
import type { WonderState } from './wonder';

/** `fire`: a foundry set alight by the Limping Forge boon. */
export type Status = 'ok' | 'noRoad' | 'noWorkers' | 'noInput' | 'noNodes' | 'paused' | 'fire';

export interface Building {
  id: number;
  type: BuildingId;
  x: number;
  y: number;
  status: Status;
  /** Current output multiplier (for display). */
  eff: number;
  /** Stopped by the player: frees its workers and stops using inputs. */
  paused: boolean;
  /** Workers actually at work this tick. */
  assigned: number;
  /** Road tiles to the nearest depot (-1 = none reachable). */
  haul: number;
  /** Taken over with a conquered island: it does not count toward the price of building more of its kind. */
  annexed?: boolean;
  /** The Great Temple's progress. */
  wonder?: WonderState;
}

export interface SaveData {
  version: 6;
  seed: number;
  /** Absent on gentle islands from before there were others. */
  kind?: IslandKindId;
  /** How many rivals share the sea (older saves: three). */
  mode?: GameModeId;
  stage: number;
  res: Record<ResourceId, number>;
  /** Older saves: goods marked for sale, before trade orders. */
  sell?: Partial<Record<ResourceId, boolean>>;
  trade?: TradeSave;
  pop: number;
  techs?: string[];
  boons?: BoonSave;
  buildings: { type: BuildingId; x: number; y: number; paused?: boolean; annexed?: boolean; wonder?: WonderState }[];
  roads?: number[];
  /** Tiles whose tree/rock was cleared with the demolish tool. */
  cleared?: number[];
  /** Tiles kept as sea so coastal buildings stay on the water after the island grows. */
  inlets?: number[];
  /** The next raid's countdown, or the raid under way. */
  raid?: RaidState;
  /** Stage and growth of each rival island. */
  rivals?: RivalSave[];
  /** A rival the player pays tribute to, and the seconds left. */
  tribute?: TributeSave;
  /** The player's attack under way. */
  expedition?: Expedition;
  /** Hoplites resting after the last expedition. */
  hopliteRest?: HopliteRest;
  /** The feast under way, or the rest after the last one. */
  feast?: FeastSave;
  requests?: RequestSave;
  /** Time played and victories; older saves did not count them. */
  victory?: VictorySave;
  feats?: FeatSave;
  savedAt: number;
}

/** Version 2 saves had four stages (Camp, Village, Town, Polis); this is where each one sits now. */
const V2_STAGE_INDEX = [0, 2, 4, 6];

/** Saves before version 4 had a single food good, which came from fishing huts, barley fields and fig trees. */
const OLD_FOOD = 'food';

/** Saves before version 5 had a 34-tile map centred on tile 17; version 5 a 48-tile one centred on tile 24, without the rival islands. */
const V4_MAP = { size: 34, centre: 17 };
const V5_MAP = { size: 48, centre: 24 };
/** Seconds of quiet before the next raid, for a save whose raid was under way when the map was redrawn around it. */
const MIGRATED_RAID_DELAY = 60;

type OldSave = Omit<SaveData, 'version'> & { version: number };

/**
 * Moves everything on an old, smaller map to the same place around the centre of the current one.
 * Raids and expeditions under way are called off: the rival islands have moved since.
 */
function recentre(data: OldSave, old: { size: number; centre: number }) {
  const k = CENTER - old.centre;
  const index = (i: number) => tileIndex((i % old.size) + k, Math.floor(i / old.size) + k);
  for (const b of data.buildings) [b.x, b.y] = [b.x + k, b.y + k];
  data.roads = data.roads?.map(index);
  data.cleared = data.cleared?.map(index);
  data.inlets = data.inlets?.map(index);
  if (data.raid?.fronts.length) data.raid = { ...data.raid, fronts: [], time: 0, next: MIGRATED_RAID_DELAY };
  delete data.expedition;
}

/** Brings an older save up to the current format. */
function migrate(data: OldSave): SaveData {
  if (data.version === 2) data.stage = V2_STAGE_INDEX[data.stage] ?? data.stage;
  if (data.version < 4) {
    const res = data.res as Record<string, number>;
    const sell = (data.sell ?? {}) as Record<string, boolean>;
    res.fish = res[OLD_FOOD] ?? 0;
    sell.fish = !!sell[OLD_FOOD];
    delete res[OLD_FOOD];
    delete sell[OLD_FOOD];
  }
  if (data.version < 6) recentre(data, data.version < 5 ? V4_MAP : V5_MAP);
  return { ...data, version: 6 };
}

/** Reads a save from JSON text: undefined when it is not a save of the current or an earlier supported format. */
export function parseSave(raw: string): SaveData | undefined {
  try {
    const data = JSON.parse(raw) as OldSave;
    const valid = [2, 3, 4, 5, 6].includes(data?.version) && Number.isFinite(data.seed) && Array.isArray(data.buildings) && typeof data.res === 'object';
    return valid ? migrate(data) : undefined;
  } catch {
    return undefined;
  }
}

export type ToastKind = 'info' | 'error' | 'good';
export type GameEvent =
  /** `quiet`: the toast comes with a sound of its own, not the error buzz. */
  | { type: 'toast'; text: string; kind: ToastKind; quiet?: boolean }
  | { type: 'stage'; from: number; to: number }
  | { type: 'feast'; what: 'begun' | 'over' }
  /** A phase of the Great Temple is finished. */
  | { type: 'wonder'; building: Building }
  | { type: 'victory'; record: VictoryRecord }
  | { type: 'feat'; feat: FeatId }
  | { type: 'request'; what: 'asked' | 'met' }
  /** `departed`: the player's own army sets out; the rest is about enemies. */
  | { type: 'raid'; what: 'departed' | 'sighted' | 'landed' | 'burned' | 'over'; x?: number; y?: number };

export const zeroRes = (): Record<ResourceId, number> => Object.fromEntries(RESOURCE_IDS.map((r) => [r, 0])) as Record<ResourceId, number>;

export const costEntries = (c: Cost) => Object.entries(c) as [ResourceId, number][];

/** Share of full output given by the workers present. */
export function crewMult(def: BuildingDef, n: number) {
  return def.workers > 0 ? n / def.workers : 1;
}

/** The four orthogonal neighbours. */
export const DIRS4: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

/** The tiles a building stands on: one, or the square around its position for a large one. */
export function footprint(type: BuildingId, x: number, y: number): [number, number][] {
  const r = ((BUILDINGS[type].size ?? 1) - 1) / 2;
  const out: [number, number][] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) out.push([x + dx, y + dy]);
  return out;
}

/** The tiles along a building's sides, where a road can reach it. */
export function doorsteps(type: BuildingId, x: number, y: number): [number, number][] {
  const r = ((BUILDINGS[type].size ?? 1) - 1) / 2;
  return DIRS4.flatMap(([dx, dy]) => Array.from({ length: 2 * r + 1 }, (_, i): [number, number] => [x + dx * (r + 1) + dy * (i - r), y + dy * (r + 1) + dx * (i - r)]));
}

export const tileIndex = (x: number, y: number) => y * SIZE + x;

export function tileCoords(i: number): [number, number] {
  const x = i % SIZE;
  return [x, (i - x) / SIZE];
}
