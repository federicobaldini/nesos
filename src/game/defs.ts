// Static game data: resources, resource nodes, buildings and island stages.

export type ResourceId = 'wood' | 'stone' | 'food' | 'olives' | 'oil' | 'planks' | 'terracotta' | 'gold';
export type NodeType = 'tree' | 'rock' | 'bush';
export type BuildingId =
  | 'hall'
  | 'house'
  | 'woodcutter'
  | 'quarry'
  | 'garden'
  | 'fishery'
  | 'olivegrove'
  | 'oilpress'
  | 'sawmill'
  | 'kiln'
  | 'harbor'
  | 'lighthouse';
export type Cost = Partial<Record<ResourceId, number>>;
/** What the player can place: a building, a road, or the bulldozer. */
export type Tool = BuildingId | 'road' | 'bulldoze';

export const RESOURCE_IDS: ResourceId[] = ['wood', 'stone', 'food', 'olives', 'oil', 'planks', 'terracotta', 'gold'];

export interface ResourceDef {
  name: string;
  icon: string;
  /** Gold earned per unit when sold at a harbor (0 = not sellable). */
  price: number;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  wood: { name: 'Wood', icon: '🪵', price: 1 },
  stone: { name: 'Stone', icon: '🪨', price: 1.5 },
  food: { name: 'Food', icon: '🐟', price: 1 },
  olives: { name: 'Olives', icon: '🫒', price: 2 },
  oil: { name: 'Olive oil', icon: '🏺', price: 10 },
  planks: { name: 'Planks', icon: '🪜', price: 4 },
  terracotta: { name: 'Terracotta', icon: '🧱', price: 6 },
  gold: { name: 'Gold', icon: '🪙', price: 0 },
};

export const NODES: Record<NodeType, { name: string; plural: string; gives: ResourceId }> = {
  tree: { name: 'Pine', plural: 'pines', gives: 'wood' },
  rock: { name: 'Limestone', plural: 'limestone rocks', gives: 'stone' },
  bush: { name: 'Lemon tree', plural: 'lemon trees', gives: 'food' },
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
    desc: 'Chops wood. Faster for each adjacent pine (max 3).',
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
    desc: 'Cuts limestone. Faster for each adjacent rock (max 3).',
    stage: 0,
    cost: { wood: 20 },
    workers: 1,
    produces: { stone: 0.3 },
    needsAdjacent: 'rock',
    placement: 'land',
    buildable: true,
  },
  garden: {
    name: 'Vegetable Garden',
    icon: '🍅',
    desc: 'Grows tomatoes and greens to feed your people. Needs grass.',
    stage: 0,
    cost: { wood: 15, stone: 5 },
    workers: 1,
    produces: { food: 0.45 },
    placement: 'grass',
    buildable: true,
  },
  fishery: {
    name: 'Fishing Hut',
    icon: '🎣',
    desc: 'Catches fish. Build on the coast.',
    stage: 0,
    cost: { wood: 18 },
    workers: 1,
    produces: { food: 0.6 },
    placement: 'coast',
    buildable: true,
  },
  olivegrove: {
    name: 'Olive Grove',
    icon: '🫒',
    desc: 'Grows olives, the pride of the island. Needs grass.',
    stage: 0,
    cost: { wood: 20, stone: 10 },
    workers: 1,
    produces: { olives: 0.35 },
    placement: 'grass',
    buildable: true,
  },
  oilpress: {
    name: 'Oil Press',
    icon: '🏺',
    desc: 'Presses olives into precious olive oil.',
    stage: 1,
    cost: { wood: 30, stone: 40 },
    workers: 2,
    consumes: { olives: 0.6 },
    produces: { oil: 0.2 },
    placement: 'land',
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
  kiln: {
    name: 'Kiln',
    icon: '🔥',
    desc: 'Fires stone and clay into terracotta tiles.',
    stage: 2,
    cost: { planks: 30, stone: 50 },
    workers: 2,
    consumes: { stone: 0.6 },
    produces: { terracotta: 0.3 },
    placement: 'land',
    buildable: true,
  },
  harbor: {
    name: 'Harbor',
    icon: '⚓',
    desc: 'Ships goods marked with 💰 for gold. Build on the coast.',
    stage: 0,
    cost: { wood: 25, stone: 10 },
    workers: 2,
    sells: 1.2,
    placement: 'coast',
    buildable: true,
  },
  lighthouse: {
    name: 'Lighthouse',
    icon: '🗼',
    desc: 'Harbors sell 50% faster. Build on the coast. Only one.',
    stage: 3,
    cost: { terracotta: 60, planks: 60, gold: 500 },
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
  'garden',
  'fishery',
  'olivegrove',
  'oilpress',
  'sawmill',
  'kiln',
  'harbor',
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
  { name: 'Camp', radius: 5.3, cost: { wood: 80, stone: 40, gold: 40 }, unlocks: '' },
  { name: 'Village', radius: 7.2, cost: { planks: 60, oil: 20, gold: 250 }, unlocks: 'Oil Press, Sawmill, more land' },
  { name: 'Town', radius: 9.8, cost: { terracotta: 80, oil: 60, gold: 1000 }, unlocks: 'Kiln, more land' },
  { name: 'City', radius: 99, cost: null, unlocks: 'Lighthouse, the whole island' },
];
