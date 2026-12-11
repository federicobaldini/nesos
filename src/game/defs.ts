// Static game data: resources, resource nodes, buildings and island stages.

export type ResourceId = 'wood' | 'stone' | 'food' | 'planks' | 'bricks' | 'gold';
export type NodeType = 'tree' | 'rock' | 'bush';
export type BuildingId =
  | 'hall'
  | 'house'
  | 'woodcutter'
  | 'quarry'
  | 'farm'
  | 'dock'
  | 'sawmill'
  | 'brickworks'
  | 'lighthouse';
export type Cost = Partial<Record<ResourceId, number>>;

export const RESOURCE_IDS: ResourceId[] = ['wood', 'stone', 'food', 'planks', 'bricks', 'gold'];

export interface ResourceDef {
  name: string;
  icon: string;
  /** Gold earned per unit when sold at a dock (0 = not sellable). */
  price: number;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  wood: { name: 'Wood', icon: '🪵', price: 1 },
  stone: { name: 'Stone', icon: '🪨', price: 1.5 },
  food: { name: 'Food', icon: '🍎', price: 1 },
  planks: { name: 'Planks', icon: '🪜', price: 4 },
  bricks: { name: 'Bricks', icon: '🧱', price: 6 },
  gold: { name: 'Gold', icon: '🪙', price: 0 },
};

export const NODES: Record<NodeType, { name: string; plural: string; gives: ResourceId }> = {
  tree: { name: 'Tree', plural: 'trees', gives: 'wood' },
  rock: { name: 'Rock', plural: 'rocks', gives: 'stone' },
  bush: { name: 'Berry bush', plural: 'bushes', gives: 'food' },
};

export type Placement = 'land' | 'grass' | 'coast';

export interface BuildingDef {
  name: string;
  icon: string;
  desc: string;
  /** Island stage (0-based) that unlocks this building. */
  stage: number;
  cost: Cost;
  workers: number;
  popCap?: number;
  produces?: Cost; // units per second
  consumes?: Cost; // units per second
  /** Output scales with adjacent nodes of this type (max 3). */
  needsAdjacent?: NodeType;
  /** Units of goods sold per second. */
  sells?: number;
  placement: Placement;
  maxCount?: number;
  buildable: boolean;
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  hall: {
    name: 'Town Hall',
    icon: '🏛️',
    desc: 'The heart of your island. Grows with every stage.',
    stage: 0,
    cost: {},
    workers: 0,
    placement: 'land',
    buildable: false,
  },
  house: {
    name: 'Cottage',
    icon: '🏠',
    desc: '+4 max population.',
    stage: 0,
    cost: { wood: 12 },
    workers: 0,
    popCap: 4,
    placement: 'land',
    buildable: true,
  },
  woodcutter: {
    name: 'Woodcutter',
    icon: '🪓',
    desc: 'Chops wood. Faster for each adjacent tree (max 3).',
    stage: 0,
    cost: { wood: 10 },
    workers: 1,
    produces: { wood: 0.35 },
    needsAdjacent: 'tree',
    placement: 'land',
    buildable: true,
  },
  quarry: {
    name: 'Quarry',
    icon: '⛏️',
    desc: 'Mines stone. Faster for each adjacent rock (max 3).',
    stage: 0,
    cost: { wood: 20 },
    workers: 1,
    produces: { stone: 0.3 },
    needsAdjacent: 'rock',
    placement: 'land',
    buildable: true,
  },
  farm: {
    name: 'Farm',
    icon: '🌾',
    desc: 'Grows food to feed your people. Needs grass.',
    stage: 0,
    cost: { wood: 15, stone: 5 },
    workers: 1,
    produces: { food: 0.5 },
    placement: 'grass',
    buildable: true,
  },
  dock: {
    name: 'Dock',
    icon: '⚓',
    desc: 'Ships goods marked with 💰 for gold. Build on the coast.',
    stage: 0,
    cost: { wood: 25, stone: 10 },
    workers: 2,
    sells: 1.2,
    placement: 'coast',
    buildable: true,
  },
  sawmill: {
    name: 'Sawmill',
    icon: '🪚',
    desc: 'Turns wood into planks.',
    stage: 1,
    cost: { wood: 40, stone: 25 },
    workers: 2,
    consumes: { wood: 0.6 },
    produces: { planks: 0.3 },
    placement: 'land',
    buildable: true,
  },
  brickworks: {
    name: 'Brickworks',
    icon: '🔥',
    desc: 'Bakes stone into bricks.',
    stage: 2,
    cost: { planks: 30, stone: 50 },
    workers: 2,
    consumes: { stone: 0.6 },
    produces: { bricks: 0.3 },
    placement: 'land',
    buildable: true,
  },
  lighthouse: {
    name: 'Lighthouse',
    icon: '🗼',
    desc: 'Docks sell 50% faster. Build on the coast. Only one.',
    stage: 3,
    cost: { bricks: 60, planks: 60, gold: 500 },
    workers: 1,
    placement: 'coast',
    maxCount: 1,
    buildable: true,
  },
};

export const BUILD_ORDER: BuildingId[] = [
  'house',
  'woodcutter',
  'quarry',
  'farm',
  'dock',
  'sawmill',
  'brickworks',
  'lighthouse',
];

export interface StageDef {
  name: string;
  /** Effective radius of usable land. */
  radius: number;
  /** Cost to advance to the next stage (null = final stage). */
  cost: Cost | null;
  unlocks: string;
}

export const STAGES: StageDef[] = [
  { name: 'Camp', radius: 4.6, cost: { wood: 80, stone: 40, gold: 40 }, unlocks: '' },
  { name: 'Village', radius: 7.2, cost: { planks: 60, food: 80, gold: 250 }, unlocks: 'Sawmill, more land' },
  { name: 'Town', radius: 9.8, cost: { bricks: 80, planks: 120, gold: 1000 }, unlocks: 'Brickworks, more land' },
  { name: 'City', radius: 99, cost: null, unlocks: 'Lighthouse, the whole island' },
];
