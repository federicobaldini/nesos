// Static game data: resources, resource nodes, buildings and island stages.

export type ResourceId =
  | 'wood'
  | 'stone'
  | 'food'
  | 'olives'
  | 'oil'
  | 'planks'
  | 'terracotta'
  | 'ore'
  | 'bronze'
  | 'paper'
  | 'scrolls'
  | 'wisdom'
  | 'gold';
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
  | 'storehouse'
  | 'mine'
  | 'papermaker'
  | 'foundry'
  | 'scriptorium'
  | 'school'
  | 'academy'
  | 'lighthouse';
export type Cost = Partial<Record<ResourceId, number>>;
/** What the player can place: a building, a road, or the demolish tool. */
export type Tool = BuildingId | 'road' | 'demolish';

export const RESOURCE_IDS: ResourceId[] = [
  'wood',
  'stone',
  'food',
  'olives',
  'oil',
  'planks',
  'terracotta',
  'ore',
  'bronze',
  'paper',
  'scrolls',
  'wisdom',
  'gold',
];

export interface ResourceDef {
  name: string;
  /** Drachmae earned per unit when sold at a harbor (0 = not sellable). */
  price: number;
  /** Not a good that is carried around (knowledge). */
  intangible?: boolean;
  /** Island stage (0-based) from which it shows in the resource bar. */
  stage?: number;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  wood: { name: 'Wood', price: 1 },
  stone: { name: 'Marble', price: 1.5 },
  food: { name: 'Food', price: 1 },
  olives: { name: 'Olives', price: 2 },
  oil: { name: 'Olive oil', price: 10, stage: 1 },
  planks: { name: 'Planks', price: 4, stage: 1 },
  terracotta: { name: 'Terracotta', price: 6, stage: 2 },
  ore: { name: 'Copper ore', price: 3, stage: 1 },
  bronze: { name: 'Bronze', price: 16, stage: 2 },
  paper: { name: 'Papyrus', price: 5, stage: 1 },
  scrolls: { name: 'Scrolls', price: 22, stage: 2 },
  wisdom: { name: 'Wisdom', price: 0, intangible: true, stage: 2 },
  gold: { name: 'Drachmae', price: 0 },
};

export const NODES: Record<NodeType, { name: string; plural: string; gives: ResourceId }> = {
  tree: { name: 'Pine', plural: 'pines', gives: 'wood' },
  rock: { name: 'Marble rock', plural: 'marble rocks', gives: 'stone' },
  bush: { name: 'Fig tree', plural: 'fig trees', gives: 'food' },
};

export type Placement = 'land' | 'grass' | 'coast';

export interface BuildingDef {
  name: string;
  desc: string;
  /** Island stage (0-based) that unlocks this building. */
  stage: number;
  cost: Cost;
  /** Workers assigned when built: output is balanced around this crew. */
  workers: number;
  /** Most workers the player can assign (defaults to `workers`). */
  maxWorkers?: number;
  /** Goods are hauled here: buildings near a depot lose nothing to transport. */
  depot?: boolean;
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
    name: 'Agora',
    desc: 'The heart of your polis. From a camp to a marble temple, it grows with every stage.',
    stage: 0,
    cost: {},
    workers: 0,
    depot: true,
    placement: 'land',
    buildable: false,
  },
  house: {
    name: 'Cottage',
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
    desc: 'Chops wood. Faster for each adjacent pine (max 3).',
    stage: 0,
    cost: { wood: 10 },
    workers: 1,
    maxWorkers: 3,
    produces: { wood: 0.35 },
    needsAdjacent: 'tree',
    placement: 'land',
    buildable: true,
  },
  quarry: {
    name: 'Quarry',
    desc: 'Cuts marble. Faster for each adjacent marble rock (max 3).',
    stage: 0,
    cost: { wood: 20 },
    workers: 1,
    maxWorkers: 3,
    produces: { stone: 0.3 },
    needsAdjacent: 'rock',
    placement: 'land',
    buildable: true,
  },
  garden: {
    name: 'Barley Field',
    desc: 'Grows barley for bread to feed your people. Needs grass.',
    stage: 0,
    cost: { wood: 15, stone: 5 },
    workers: 1,
    maxWorkers: 3,
    produces: { food: 0.45 },
    placement: 'grass',
    buildable: true,
  },
  fishery: {
    name: 'Fishing Hut',
    desc: 'Catches fish. Build on the coast.',
    stage: 0,
    cost: { wood: 18 },
    workers: 1,
    maxWorkers: 2,
    produces: { food: 0.6 },
    placement: 'coast',
    buildable: true,
  },
  olivegrove: {
    name: 'Olive Grove',
    desc: 'Grows olives, the pride of the island. Needs grass.',
    stage: 0,
    cost: { wood: 20, stone: 10 },
    workers: 1,
    maxWorkers: 3,
    produces: { olives: 0.35 },
    placement: 'grass',
    buildable: true,
  },
  oilpress: {
    name: 'Oil Press',
    desc: 'Presses olives into precious olive oil.',
    stage: 1,
    cost: { wood: 30, stone: 40 },
    workers: 2,
    maxWorkers: 4,
    consumes: { olives: 0.6 },
    produces: { oil: 0.2 },
    placement: 'land',
    buildable: true,
  },
  sawmill: {
    name: 'Carpenter',
    desc: 'Saws logs into planks by hand.',
    stage: 1,
    cost: { wood: 40, stone: 25 },
    workers: 2,
    maxWorkers: 4,
    consumes: { wood: 0.6 },
    produces: { planks: 0.3 },
    placement: 'land',
    buildable: true,
  },
  kiln: {
    name: 'Kiln',
    desc: 'Fires clay into terracotta roof tiles and pottery.',
    stage: 2,
    cost: { planks: 30, stone: 50 },
    workers: 2,
    maxWorkers: 4,
    consumes: { stone: 0.6 },
    produces: { terracotta: 0.3 },
    placement: 'land',
    buildable: true,
  },
  harbor: {
    name: 'Harbor',
    desc: 'Ships goods marked for sale to other cities for drachmae. Build on the coast.',
    stage: 0,
    cost: { wood: 25, stone: 10 },
    workers: 2,
    maxWorkers: 4,
    sells: 1.2,
    placement: 'coast',
    buildable: true,
  },
  storehouse: {
    name: 'Storehouse',
    desc: 'A depot where carriers unload goods. Buildings far from the Agora work faster with one nearby.',
    stage: 1,
    cost: { wood: 40, stone: 30 },
    workers: 1,
    depot: true,
    placement: 'land',
    buildable: true,
  },
  mine: {
    name: 'Copper Mine',
    desc: 'Digs copper ore out of the hills. Faster for each adjacent marble rock (max 3).',
    stage: 1,
    cost: { wood: 40, stone: 30 },
    workers: 2,
    maxWorkers: 4,
    produces: { ore: 0.25 },
    needsAdjacent: 'rock',
    placement: 'land',
    buildable: true,
  },
  papermaker: {
    name: 'Papyrus Workshop',
    desc: 'Grows reeds by the shore and presses them into sheets of papyrus. Build on the coast.',
    stage: 1,
    cost: { wood: 30, stone: 15 },
    workers: 2,
    maxWorkers: 3,
    produces: { paper: 0.2 },
    placement: 'coast',
    buildable: true,
  },
  foundry: {
    name: 'Foundry',
    desc: 'Smelts copper ore over a charcoal fire into bronze.',
    stage: 2,
    cost: { stone: 50, planks: 25 },
    workers: 2,
    maxWorkers: 4,
    consumes: { ore: 0.4, wood: 0.3 },
    produces: { bronze: 0.15 },
    placement: 'land',
    buildable: true,
  },
  scriptorium: {
    name: 'Scriptorium',
    desc: 'Scribes copy texts onto papyrus scrolls, with ink made from lamp soot and oil.',
    stage: 2,
    cost: { stone: 50, planks: 30 },
    workers: 2,
    maxWorkers: 3,
    consumes: { paper: 0.3, oil: 0.1 },
    produces: { scrolls: 0.12 },
    placement: 'land',
    buildable: true,
  },
  school: {
    name: 'School',
    desc: 'Teachers read the scrolls with their pupils, turning them into wisdom for advanced discoveries.',
    stage: 2,
    cost: { stone: 60, planks: 20 },
    workers: 2,
    maxWorkers: 4,
    consumes: { scrolls: 0.06 },
    produces: { wisdom: 0.2 },
    placement: 'land',
    buildable: true,
  },
  academy: {
    name: 'Academy',
    desc: 'Philosophers debate in an olive grove: a great source of wisdom. Only one.',
    stage: 3,
    cost: { stone: 150, bronze: 40, terracotta: 40, gold: 800 },
    workers: 4,
    maxWorkers: 6,
    consumes: { scrolls: 0.15, oil: 0.1 },
    produces: { wisdom: 0.6 },
    placement: 'land',
    maxCount: 1,
    buildable: true,
  },
  lighthouse: {
    name: 'Beacon Tower',
    desc: 'Its fire guides merchant ships: harbors sell 50% faster. Build on the coast. Only one.',
    stage: 3,
    cost: { terracotta: 60, bronze: 20, gold: 500 },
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
  'storehouse',
  'mine',
  'papermaker',
  'foundry',
  'scriptorium',
  'school',
  'academy',
  'lighthouse',
];

// ---------------- transport ----------------

/** Road tiles a carrier walks to a depot before output starts to drop. */
export const HAUL_FREE_TILES = 5;
/** Highest share of output lost to long hauls. */
export const HAUL_MAX_LOSS = 0.5;
/** Carriers get better with technologies: each tier loses less output per extra road tile. */
export const TRANSPORT_TIERS: { name: string; lossPerTile: number }[] = [
  { name: 'Porters', lossPerTile: 0.03 },
  { name: 'Pack donkeys', lossPerTile: 0.02 },
  { name: 'Ox carts', lossPerTile: 0.012 },
  { name: 'Horse carts', lossPerTile: 0.006 },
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
  { name: 'Village', radius: 7.2, cost: { planks: 60, oil: 20, gold: 250 }, unlocks: 'Oil Press, Carpenter, Storehouse, Copper Mine, Papyrus Workshop, more land' },
  { name: 'Town', radius: 9.8, cost: { terracotta: 60, bronze: 20, wisdom: 15, gold: 1000 }, unlocks: 'Kiln, Foundry, Scriptorium, School, more land' },
  { name: 'Polis', radius: 99, cost: null, unlocks: 'Academy, Beacon Tower, a marble temple, the whole island' },
];

// ---------------- technology tree ----------------

export type TechEffect =
  | { kind: 'click'; mult: number }
  | { kind: 'production'; building: BuildingId; mult: number }
  | { kind: 'allProduction'; mult: number }
  | { kind: 'sell'; mult: number }
  | { kind: 'housing'; add: number }
  | { kind: 'transport'; tier: number };

export type TechBranch = 'tools' | 'farming' | 'trade' | 'transport' | 'civic';
export const TECH_BRANCHES: { id: TechBranch; name: string }[] = [
  { id: 'tools', name: 'Tools' },
  { id: 'farming', name: 'Farming' },
  { id: 'trade', name: 'Trade' },
  { id: 'transport', name: 'Transport' },
  { id: 'civic', name: 'Civic life' },
];

export interface TechDef {
  id: string;
  name: string;
  desc: string;
  branch: TechBranch;
  /** Column in the tree (0 = first). */
  tier: number;
  cost: Cost;
  requires: string[];
  /** Island stage (0-based) needed before it can be researched. */
  stage: number;
  effects: TechEffect[];
}

// SAMPLE CONTENT: the structure is final, names, costs and effects are placeholders to be designed.
export const TECHS: TechDef[] = [
  { id: 'bronzeTools', name: 'Bronze Tools', desc: 'Each click gathers twice as much.', branch: 'tools', tier: 0, cost: { gold: 15 }, requires: [], stage: 0, effects: [{ kind: 'click', mult: 2 }] },
  { id: 'ironTools', name: 'Iron Tools', desc: 'Each click gathers twice as much again.', branch: 'tools', tier: 1, cost: { gold: 60 }, requires: ['bronzeTools'], stage: 0, effects: [{ kind: 'click', mult: 2 }] },
  { id: 'masonry', name: 'Masonry', desc: 'Quarries cut 50% more marble.', branch: 'tools', tier: 2, cost: { gold: 200, planks: 20 }, requires: ['ironTools'], stage: 1, effects: [{ kind: 'production', building: 'quarry', mult: 1.5 }] },
  { id: 'plough', name: 'Plough', desc: 'Barley fields grow 25% more.', branch: 'farming', tier: 0, cost: { gold: 30 }, requires: [], stage: 0, effects: [{ kind: 'production', building: 'garden', mult: 1.25 }] },
  { id: 'grafting', name: 'Olive Grafting', desc: 'Olive groves yield 25% more.', branch: 'farming', tier: 1, cost: { gold: 80 }, requires: ['plough'], stage: 0, effects: [{ kind: 'production', building: 'olivegrove', mult: 1.25 }] },
  { id: 'screwPress', name: 'Screw Press', desc: 'Oil presses work 50% faster.', branch: 'farming', tier: 2, cost: { gold: 250, planks: 30 }, requires: ['grafting'], stage: 1, effects: [{ kind: 'production', building: 'oilpress', mult: 1.5 }] },
  { id: 'coinage', name: 'Coinage', desc: 'Harbors ship 25% more goods.', branch: 'trade', tier: 0, cost: { gold: 40 }, requires: [], stage: 0, effects: [{ kind: 'sell', mult: 1.25 }] },
  { id: 'merchantShips', name: 'Merchant Ships', desc: 'Harbors ship 25% more goods.', branch: 'trade', tier: 1, cost: { gold: 150 }, requires: ['coinage'], stage: 1, effects: [{ kind: 'sell', mult: 1.25 }] },
  { id: 'tradeLeague', name: 'Trade League', desc: 'Harbors ship 50% more goods.', branch: 'trade', tier: 2, cost: { gold: 600, oil: 20 }, requires: ['merchantShips'], stage: 2, effects: [{ kind: 'sell', mult: 1.5 }] },
  { id: 'packDonkeys', name: 'Pack Donkeys', desc: 'Donkeys carry the goods: long hauls lose less.', branch: 'transport', tier: 0, cost: { gold: 35 }, requires: [], stage: 0, effects: [{ kind: 'transport', tier: 1 }] },
  { id: 'wheel', name: 'Ox Carts', desc: 'Carts on wheels haul even more per trip.', branch: 'transport', tier: 1, cost: { gold: 180, planks: 20 }, requires: ['packDonkeys'], stage: 1, effects: [{ kind: 'transport', tier: 2 }] },
  { id: 'horseCarts', name: 'Horse Carts', desc: 'Fast horse carts: distance barely matters.', branch: 'transport', tier: 2, cost: { gold: 550, oil: 20 }, requires: ['wheel'], stage: 2, effects: [{ kind: 'transport', tier: 3 }] },
  { id: 'courtyards', name: 'Courtyard Houses', desc: 'Each cottage houses 2 more people.', branch: 'civic', tier: 0, cost: { gold: 50 }, requires: [], stage: 0, effects: [{ kind: 'housing', add: 2 }] },
  { id: 'wells', name: 'Public Wells', desc: 'Each cottage houses 2 more people.', branch: 'civic', tier: 1, cost: { gold: 200, stone: 40 }, requires: ['courtyards'], stage: 1, effects: [{ kind: 'housing', add: 2 }] },
  { id: 'philosophy', name: 'Philosophy', desc: 'All buildings produce 10% more.', branch: 'civic', tier: 2, cost: { gold: 400, wisdom: 15 }, requires: ['wells', 'screwPress'], stage: 2, effects: [{ kind: 'allProduction', mult: 1.1 }] },
  { id: 'bronzeCasting', name: 'Bronze Casting', desc: 'Foundries cast 50% more bronze.', branch: 'tools', tier: 3, cost: { gold: 300, wisdom: 10 }, requires: ['masonry'], stage: 2, effects: [{ kind: 'production', building: 'foundry', mult: 1.5 }] },
  { id: 'cropRotation', name: 'Crop Rotation', desc: 'Barley fields grow 50% more.', branch: 'farming', tier: 3, cost: { gold: 300, wisdom: 15 }, requires: ['screwPress'], stage: 2, effects: [{ kind: 'production', building: 'garden', mult: 1.5 }] },
  { id: 'astronomy', name: 'Astronomy', desc: 'Sailors steer by the stars: harbors ship 30% more goods.', branch: 'trade', tier: 3, cost: { gold: 800, wisdom: 40 }, requires: ['tradeLeague'], stage: 3, effects: [{ kind: 'sell', mult: 1.3 }] },
  { id: 'library', name: 'Great Library', desc: 'Scriptoria copy 50% more scrolls.', branch: 'civic', tier: 3, cost: { gold: 600, wisdom: 30 }, requires: ['philosophy'], stage: 3, effects: [{ kind: 'production', building: 'scriptorium', mult: 1.5 }] },
];
