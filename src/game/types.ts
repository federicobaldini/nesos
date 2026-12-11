// Shared simulation types and small helpers: buildings, save format, events, resource maps and tile directions.
import { RESOURCE_IDS, type BuildingDef, type BuildingId, type Cost, type ResourceId } from './defs';
import { CENTER, SIZE } from './island';
import type { RaidState } from './raids';
import type { Expedition } from './expeditions';
import type { RivalSave } from './rivals';

export type Status = 'ok' | 'noRoad' | 'noWorkers' | 'noInput' | 'noNodes' | 'paused';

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
}

export interface SaveData {
  version: 5;
  seed: number;
  stage: number;
  res: Record<ResourceId, number>;
  sell: Record<ResourceId, boolean>;
  pop: number;
  techs?: string[];
  buildings: { type: BuildingId; x: number; y: number; paused?: boolean }[];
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
  tribute?: { rival: number; left: number };
  /** The player's attack under way. */
  expedition?: Expedition;
  savedAt: number;
}

/** Version 2 saves had four stages (Camp, Village, Town, Polis); this is where each one sits now. */
const V2_STAGE_INDEX = [0, 2, 4, 6];

/** Saves before version 4 had a single food good, which came from fishing huts, barley fields and fig trees. */
const OLD_FOOD = 'food';

/** Saves before version 5 had a 34-tile map centred on tile 17. */
const V4_SIZE = 34;
const V4_CENTER = 17;

type OldSave = Omit<SaveData, 'version'> & { version: number };

/** Moves everything on an old, smaller map to the same place around the centre of the current one. */
function recentre(data: OldSave) {
  const k = CENTER - V4_CENTER;
  const index = (i: number) => tileIndex((i % V4_SIZE) + k, Math.floor(i / V4_SIZE) + k);
  for (const b of data.buildings) [b.x, b.y] = [b.x + k, b.y + k];
  data.roads = data.roads?.map(index);
  data.cleared = data.cleared?.map(index);
  data.inlets = data.inlets?.map(index);
  for (const f of data.raid?.fronts ?? []) {
    Object.assign(f, { landX: f.landX + k, landY: f.landY + k, x: f.x + k, y: f.y + k });
    if (f.squad) Object.assign(f.squad, { x: f.squad.x + k, y: f.squad.y + k });
  }
}

/** Brings an older save up to the current format. */
function migrate(data: OldSave): SaveData {
  if (data.version === 2) data.stage = V2_STAGE_INDEX[data.stage] ?? data.stage;
  if (data.version < 4) {
    const res = data.res as Record<string, number>;
    const sell = data.sell as Record<string, boolean>;
    res.fish = res[OLD_FOOD] ?? 0;
    sell.fish = !!sell[OLD_FOOD];
    delete res[OLD_FOOD];
    delete sell[OLD_FOOD];
  }
  if (data.version < 5) recentre(data);
  return { ...data, version: 5 };
}

/** Reads a save from JSON text: undefined when it is not a save of the current or an earlier supported format. */
export function parseSave(raw: string): SaveData | undefined {
  try {
    const data = JSON.parse(raw) as OldSave;
    const valid = [2, 3, 4, 5].includes(data?.version) && Number.isFinite(data.seed) && Array.isArray(data.buildings) && typeof data.res === 'object';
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
  | { type: 'raid'; what: 'sighted' | 'landed' | 'burned' | 'over'; x?: number; y?: number };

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

export const tileIndex = (x: number, y: number) => y * SIZE + x;

export function tileCoords(i: number): [number, number] {
  const x = i % SIZE;
  return [x, (i - x) / SIZE];
}
