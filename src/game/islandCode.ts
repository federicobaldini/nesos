// Island codes: the kind of island and its seed in a short text, so players can share an island and settle on the same one.
import { ISLAND_KINDS, type IslandKindId } from './defs';

export interface IslandPick {
  kind: IslandKindId;
  seed: number;
}

const MAX_SEED = 1e9;
/** Seeds are written in letters and digits, to keep them short. */
const RADIX = 36;

export const randomSeed = () => Math.floor(Math.random() * MAX_SEED);

export const kindDef = (id: IslandKindId) => ISLAND_KINDS.find((k) => k.id === id) ?? ISLAND_KINDS[0];

export const islandCode = ({ kind, seed }: IslandPick) => `${kind}-${seed.toString(RADIX)}`;

/** The island a code stands for, or null if it is not one. Capitals and spaces around it do not matter. */
export function parseIslandCode(text: string): IslandPick | null {
  const [, name, digits] = text.trim().toLowerCase().match(/^([a-z]+)-([0-9a-z]+)$/) ?? [];
  const kind = ISLAND_KINDS.find((k) => k.id === name)?.id;
  const seed = parseInt(digits, RADIX);
  return kind && seed < MAX_SEED ? { kind, seed } : null;
}
