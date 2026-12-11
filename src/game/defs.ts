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
export type NodeType = 'tree' | 'rock' | 'bush' | 'copper';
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

export type ResourceGroup = 'core' | 'raw' | 'crafted';
export const RESOURCE_GROUPS: { id: Exclude<ResourceGroup, 'core'>; name: string }[] = [
  { id: 'raw', name: 'Raw materials' },
  { id: 'crafted', name: 'Crafted goods' },
];

export interface ResourceDef {
  name: string;
  /** Drachmae earned per unit when sold at a harbor (0 = not sellable). */
  price: number;
  /** core: always in the top bar; the others are listed in the Goods panel. */
  group: ResourceGroup;
  /** Not a good that is carried around (knowledge). */
  intangible?: boolean;
  /** Island stage (0-based) from which it shows in the resource bar. */
  stage?: number;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  wood: { name: 'Wood', price: 1, group: 'raw' },
  stone: { name: 'Marble', price: 1.5, group: 'raw' },
  food: { name: 'Food', price: 1, group: 'core' },
  olives: { name: 'Olives', price: 2, group: 'raw' },
  oil: { name: 'Olive oil', price: 10, group: 'crafted', stage: 1 },
  planks: { name: 'Planks', price: 4, group: 'crafted', stage: 1 },
  terracotta: { name: 'Terracotta', price: 6, group: 'crafted', stage: 3 },
  ore: { name: 'Copper ore', price: 3, group: 'raw', stage: 2 },
  bronze: { name: 'Bronze', price: 16, group: 'crafted', stage: 3 },
  paper: { name: 'Papyrus', price: 5, group: 'crafted', stage: 2 },
  scrolls: { name: 'Scrolls', price: 22, group: 'crafted', stage: 4 },
  wisdom: { name: 'Wisdom', price: 0, group: 'core', intangible: true, stage: 4 },
  gold: { name: 'Drachmae', price: 0, group: 'core' },
};

export const NODES: Record<NodeType, { name: string; plural: string; gives: ResourceId }> = {
  tree: { name: 'Pine', plural: 'pines', gives: 'wood' },
  rock: { name: 'Marble rock', plural: 'marble rocks', gives: 'stone' },
  bush: { name: 'Fig tree', plural: 'fig trees', gives: 'food' },
  copper: { name: 'Copper vein', plural: 'copper veins', gives: 'ore' },
};

export type Placement = 'land' | 'grass' | 'coast';

export interface BuildingDef {
  name: string;
  desc: string;
  /** Island stage (0-based) that unlocks this building. */
  stage: number;
  cost: Cost;
  /** Most people who can work here: output grows with each one present. */
  workers: number;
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
  /** Coastal building that must face the open sea, not an inland lake. */
  openSea?: boolean;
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
    consumes: { wood: 0.6 },
    produces: { planks: 0.3 },
    placement: 'land',
    buildable: true,
  },
  kiln: {
    name: 'Kiln',
    desc: 'Fires clay into terracotta roof tiles and pottery.',
    stage: 3,
    cost: { planks: 30, stone: 50 },
    workers: 2,
    consumes: { stone: 0.6 },
    produces: { terracotta: 0.3 },
    placement: 'land',
    buildable: true,
  },
  harbor: {
    name: 'Harbor',
    desc: 'Ships goods marked for sale to other cities for drachmae. Build on the coast, facing the open sea.',
    stage: 0,
    cost: { wood: 25, stone: 10 },
    workers: 2,
    sells: 1.2,
    placement: 'coast',
    openSea: true,
    buildable: true,
  },
  storehouse: {
    name: 'Storehouse',
    desc: 'A depot where carriers unload goods. Buildings far from the Agora work faster with one nearby.',
    stage: 2,
    cost: { wood: 40, stone: 30 },
    workers: 1,
    depot: true,
    placement: 'land',
    buildable: true,
  },
  mine: {
    name: 'Copper Mine',
    desc: 'Digs copper ore out of the hills. Build it next to copper veins: faster for each one (max 3).',
    stage: 2,
    cost: { wood: 40, stone: 30 },
    workers: 2,
    produces: { ore: 0.25 },
    needsAdjacent: 'copper',
    placement: 'land',
    buildable: true,
  },
  papermaker: {
    name: 'Papyrus Workshop',
    desc: 'Grows reeds by the shore and presses them into sheets of papyrus. Build on the coast.',
    stage: 2,
    cost: { wood: 30, stone: 15 },
    workers: 2,
    produces: { paper: 0.2 },
    placement: 'coast',
    buildable: true,
  },
  foundry: {
    name: 'Foundry',
    desc: 'Smelts copper ore over a charcoal fire into bronze.',
    stage: 3,
    cost: { stone: 50, planks: 25 },
    workers: 2,
    consumes: { ore: 0.4, wood: 0.3 },
    produces: { bronze: 0.15 },
    placement: 'land',
    buildable: true,
  },
  scriptorium: {
    name: 'Scriptorium',
    desc: 'Scribes copy texts onto papyrus scrolls, with ink made from lamp soot and oil.',
    stage: 4,
    cost: { stone: 50, planks: 30 },
    workers: 2,
    consumes: { paper: 0.3, oil: 0.1 },
    produces: { scrolls: 0.12 },
    placement: 'land',
    buildable: true,
  },
  school: {
    name: 'School',
    desc: 'Teachers read the scrolls with their pupils, turning them into wisdom for advanced discoveries.',
    stage: 4,
    cost: { stone: 60, planks: 20 },
    workers: 2,
    consumes: { scrolls: 0.06 },
    produces: { wisdom: 0.2 },
    placement: 'land',
    buildable: true,
  },
  academy: {
    name: 'Academy',
    desc: 'Philosophers debate in an olive grove: a great source of wisdom. Only one.',
    stage: 6,
    cost: { stone: 150, bronze: 40, terracotta: 40, gold: 800 },
    workers: 4,
    consumes: { scrolls: 0.15, oil: 0.1 },
    produces: { wisdom: 0.6 },
    placement: 'land',
    maxCount: 1,
    buildable: true,
  },
  lighthouse: {
    name: 'Beacon Tower',
    desc: 'Its fire guides merchant ships: harbors sell 50% faster. Build on the coast, facing the open sea. Only one.',
    stage: 5,
    cost: { terracotta: 60, bronze: 20, gold: 500 },
    workers: 1,
    placement: 'coast',
    openSea: true,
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

// ---------------- economy ----------------

/** Food eaten per citizen per second. */
export const FOOD_PER_POP = 0.06;
/** Citizens gained per second while everyone is fed and there is room. */
export const POP_GROWTH = 0.2;
/** Each building of a type costs this much more than the previous one. */
export const COST_GROWTH = 1.15;
/** Citizens housed by the Agora at each stage. */
export const HALL_POP = [3, 4, 5, 6, 8, 10, 12];
export const ROAD_COST: Cost = { stone: 1 };
/** Drachmae paid to the workers who tear down a road or a building. Pines and rocks are cleared for free. */
export const DEMOLISH_COST = { road: 1, building: 10 };
/** Resources given by clearing a tree or rock with the demolish tool. */
export const CLEAR_NODE_YIELD = 5;
/** Harbors sell this much faster while the Beacon Tower burns. */
export const BEACON_SELL_MULT = 1.5;
/** Most nodes that count toward a building's output. */
export const MAX_ADJACENT_NODES = 3;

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
  /** How the Agora looks at this stage. */
  agora: AgoraLook;
}

export type AgoraLook = 'camp' | 'megaron' | 'stoa' | 'temple';

export const STAGES: StageDef[] = [
  { name: 'Camp', radius: 5.3, cost: { wood: 80, stone: 40, gold: 40 }, unlocks: '', agora: 'camp' },
  { name: 'Hamlet', radius: 6.3, cost: { planks: 40, oil: 10, gold: 150 }, unlocks: 'Oil Press, Carpenter, more land', agora: 'megaron' },
  { name: 'Village', radius: 7.2, cost: { planks: 80, oil: 30, paper: 30, gold: 400 }, unlocks: 'Storehouse, Copper Mine, Papyrus Workshop, more land', agora: 'megaron' },
  { name: 'Market Town', radius: 8.5, cost: { terracotta: 60, bronze: 20, gold: 1000 }, unlocks: 'Kiln, Foundry, more land', agora: 'stoa' },
  { name: 'Town', radius: 9.8, cost: { bronze: 50, scrolls: 30, wisdom: 25, gold: 2000 }, unlocks: 'Scriptorium, School, more land', agora: 'stoa' },
  { name: 'City', radius: 11.5, cost: { terracotta: 150, bronze: 80, wisdom: 60, gold: 4000 }, unlocks: 'Beacon Tower, more land', agora: 'stoa' },
  { name: 'Polis', radius: 99, cost: null, unlocks: 'Academy, a marble temple, the whole island', agora: 'temple' },
];

// ---------------- technology tree ----------------

export type TechEffect =
  | { kind: 'click'; mult: number }
  | { kind: 'production'; building: BuildingId; mult: number }
  | { kind: 'allProduction'; mult: number }
  | { kind: 'sell'; mult: number }
  | { kind: 'housing'; add: number }
  | { kind: 'transport'; tier: number }
  /** Sale price of one good. */
  | { kind: 'price'; res: ResourceId; mult: number }
  /** Food eaten per citizen. */
  | { kind: 'foodUse'; mult: number }
  /** Speed of population growth. */
  | { kind: 'growth'; mult: number }
  /** Extra road tiles carriers walk before output starts to drop. */
  | { kind: 'haulFree'; add: number }
  /** Cost of every building. */
  | { kind: 'buildCost'; mult: number };

export type TechBranch = 'crafts' | 'farming' | 'sea' | 'transport' | 'civic' | 'learning';
export const TECH_BRANCHES: { id: TechBranch; name: string }[] = [
  { id: 'crafts', name: 'Crafts' },
  { id: 'farming', name: 'Farming' },
  { id: 'sea', name: 'Sea & trade' },
  { id: 'transport', name: 'Transport' },
  { id: 'civic', name: 'Civic life' },
  { id: 'learning', name: 'Learning' },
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

/**
 * One discovery per branch and tier. Early tiers cost drachmae and basic goods, later ones need
 * the goods of each stage, and the last ones need wisdom from schools.
 */
export const TECHS: TechDef[] = [
  // Crafts: gathering, marble, copper and bronze
  { id: 'bronzeTools', name: 'Bronze Tools', desc: 'Each click gathers twice as much.', branch: 'crafts', tier: 0, cost: { gold: 15 }, requires: [], stage: 0, effects: [{ kind: 'click', mult: 2 }] },
  { id: 'ironTools', name: 'Iron Tools', desc: 'Each click gathers twice as much again. Woodcutters work 20% faster.', branch: 'crafts', tier: 1, cost: { gold: 80, stone: 40 }, requires: ['bronzeTools'], stage: 0, effects: [{ kind: 'click', mult: 2 }, { kind: 'production', building: 'woodcutter', mult: 1.2 }] },
  { id: 'masonry', name: 'Masonry', desc: 'Quarries cut 50% more marble.', branch: 'crafts', tier: 2, cost: { gold: 340, planks: 35 }, requires: ['ironTools'], stage: 1, effects: [{ kind: 'production', building: 'quarry', mult: 1.5 }] },
  { id: 'deepShafts', name: 'Deep Shafts', desc: 'Timbered galleries: copper mines dig 50% more ore.', branch: 'crafts', tier: 3, cost: { gold: 660, planks: 90 }, requires: ['masonry'], stage: 2, effects: [{ kind: 'production', building: 'mine', mult: 1.5 }] },
  { id: 'bronzeCasting', name: 'Bronze Casting', desc: 'Foundries cast 50% more bronze.', branch: 'crafts', tier: 4, cost: { gold: 1100, ore: 170 }, requires: ['deepShafts'], stage: 3, effects: [{ kind: 'production', building: 'foundry', mult: 1.5 }] },
  { id: 'lostWax', name: 'Lost-Wax Casting', desc: 'Fine bronze statuettes: bronze sells for 50% more, kilns fire 30% more.', branch: 'crafts', tier: 5, cost: { gold: 2450, bronze: 110, wisdom: 70 }, requires: ['bronzeCasting'], stage: 4, effects: [{ kind: 'price', res: 'bronze', mult: 1.5 }, { kind: 'production', building: 'kiln', mult: 1.3 }] },

  // Farming: food, olives and oil
  { id: 'plough', name: 'Plough', desc: 'Barley fields grow 25% more.', branch: 'farming', tier: 0, cost: { gold: 30 }, requires: [], stage: 0, effects: [{ kind: 'production', building: 'garden', mult: 1.25 }] },
  { id: 'grafting', name: 'Olive Grafting', desc: 'Olive groves yield 25% more.', branch: 'farming', tier: 1, cost: { gold: 100, wood: 50 }, requires: ['plough'], stage: 0, effects: [{ kind: 'production', building: 'olivegrove', mult: 1.25 }] },
  { id: 'screwPress', name: 'Screw Press', desc: 'Oil presses work 50% faster.', branch: 'farming', tier: 2, cost: { gold: 430, planks: 50 }, requires: ['grafting'], stage: 1, effects: [{ kind: 'production', building: 'oilpress', mult: 1.5 }] },
  { id: 'irrigation', name: 'Irrigation', desc: 'Channels from the springs: barley fields and olive groves grow 30% more.', branch: 'farming', tier: 3, cost: { gold: 660, stone: 180 }, requires: ['screwPress'], stage: 2, effects: [{ kind: 'production', building: 'garden', mult: 1.3 }, { kind: 'production', building: 'olivegrove', mult: 1.3 }] },
  { id: 'cropRotation', name: 'Crop Rotation', desc: 'Barley fields grow 50% more.', branch: 'farming', tier: 4, cost: { gold: 840, wisdom: 30 }, requires: ['irrigation'], stage: 4, effects: [{ kind: 'production', building: 'garden', mult: 1.5 }] },
  { id: 'granaries', name: 'Granaries', desc: 'Grain kept dry in sealed jars: people eat 25% less food.', branch: 'farming', tier: 5, cost: { gold: 1750, terracotta: 180, wisdom: 70 }, requires: ['cropRotation'], stage: 5, effects: [{ kind: 'foodUse', mult: 0.75 }] },

  // Sea & trade: fishing, harbors and prices
  { id: 'coinage', name: 'Coinage', desc: 'Harbors ship 25% more goods.', branch: 'sea', tier: 0, cost: { gold: 40 }, requires: [], stage: 0, effects: [{ kind: 'sell', mult: 1.25 }] },
  { id: 'fishingNets', name: 'Fishing Nets', desc: 'Fishing huts catch 50% more fish.', branch: 'sea', tier: 1, cost: { gold: 80, wood: 50 }, requires: ['coinage'], stage: 0, effects: [{ kind: 'production', building: 'fishery', mult: 1.5 }] },
  { id: 'merchantShips', name: 'Merchant Ships', desc: 'Harbors ship 25% more goods.', branch: 'sea', tier: 2, cost: { gold: 260, planks: 50 }, requires: ['fishingNets'], stage: 1, effects: [{ kind: 'sell', mult: 1.25 }] },
  { id: 'tradeLeague', name: 'Trade League', desc: 'Harbors ship 50% more goods.', branch: 'sea', tier: 3, cost: { gold: 1300, oil: 45 }, requires: ['merchantShips'], stage: 3, effects: [{ kind: 'sell', mult: 1.5 }] },
  { id: 'stampedAmphorae', name: 'Stamped Amphorae', desc: 'Trusted seals on every jar: olive oil and terracotta sell for 30% more.', branch: 'sea', tier: 4, cost: { gold: 1400, terracotta: 110, wisdom: 30 }, requires: ['tradeLeague'], stage: 4, effects: [{ kind: 'price', res: 'oil', mult: 1.3 }, { kind: 'price', res: 'terracotta', mult: 1.3 }] },
  { id: 'astronomy', name: 'Astronomy', desc: 'Sailors steer by the stars: harbors ship 30% more goods.', branch: 'sea', tier: 5, cost: { gold: 2800, wisdom: 140 }, requires: ['stampedAmphorae', 'mathematics'], stage: 5, effects: [{ kind: 'sell', mult: 1.3 }] },

  // Transport: carriers and roads
  { id: 'packDonkeys', name: 'Pack Donkeys', desc: 'Donkeys carry the goods: long hauls lose less.', branch: 'transport', tier: 0, cost: { gold: 35 }, requires: [], stage: 0, effects: [{ kind: 'transport', tier: 1 }] },
  { id: 'waystations', name: 'Waystations', desc: 'Rest stops for carriers: 3 more road tiles before long hauls lose output.', branch: 'transport', tier: 1, cost: { gold: 120, wood: 80 }, requires: ['packDonkeys'], stage: 0, effects: [{ kind: 'haulFree', add: 3 }] },
  { id: 'wheel', name: 'Ox Carts', desc: 'Carts on wheels haul even more per trip.', branch: 'transport', tier: 2, cost: { gold: 310, planks: 35 }, requires: ['waystations'], stage: 1, effects: [{ kind: 'transport', tier: 2 }] },
  { id: 'pavedRoads', name: 'Paved Roads', desc: 'Stone-paved streets: 4 more road tiles before long hauls lose output.', branch: 'transport', tier: 3, cost: { gold: 660, stone: 260 }, requires: ['wheel'], stage: 2, effects: [{ kind: 'haulFree', add: 4 }] },
  { id: 'horseCarts', name: 'Horse Carts', desc: 'Fast horse carts: distance barely matters.', branch: 'transport', tier: 4, cost: { gold: 1550, oil: 55 }, requires: ['pavedRoads'], stage: 3, effects: [{ kind: 'transport', tier: 3 }] },
  { id: 'diolkos', name: 'Diolkos', desc: 'A paved trackway across the island: 5 more road tiles before long hauls lose output.', branch: 'transport', tier: 5, cost: { gold: 2800, stone: 700, bronze: 100 }, requires: ['horseCarts'], stage: 5, effects: [{ kind: 'haulFree', add: 5 }] },

  // Civic life: homes, people and building
  { id: 'courtyards', name: 'Courtyard Houses', desc: 'Each cottage houses 2 more people.', branch: 'civic', tier: 0, cost: { gold: 50 }, requires: [], stage: 0, effects: [{ kind: 'housing', add: 2 }] },
  { id: 'festivals', name: 'Festivals', desc: 'Feasts for the gods draw settlers: the population grows twice as fast.', branch: 'civic', tier: 1, cost: { gold: 100, food: 100 }, requires: ['courtyards'], stage: 0, effects: [{ kind: 'growth', mult: 2 }] },
  { id: 'wells', name: 'Public Wells', desc: 'Each cottage houses 2 more people.', branch: 'civic', tier: 2, cost: { gold: 340, stone: 70 }, requires: ['festivals'], stage: 2, effects: [{ kind: 'housing', add: 2 }] },
  { id: 'guilds', name: 'Builders\' Guilds', desc: 'Skilled builders: every building costs 15% less.', branch: 'civic', tier: 3, cost: { gold: 770, planks: 130 }, requires: ['wells', 'masonry'], stage: 2, effects: [{ kind: 'buildCost', mult: 0.85 }] },
  { id: 'democracy', name: 'Democracy', desc: 'Citizens vote in the assembly: all buildings produce 10% more.', branch: 'civic', tier: 4, cost: { gold: 1700, wisdom: 55 }, requires: ['guilds', 'philosophy'], stage: 4, effects: [{ kind: 'allProduction', mult: 1.1 }] },
  { id: 'theater', name: 'Theater', desc: 'Cottages house 2 more people and all buildings produce 5% more.', branch: 'civic', tier: 5, cost: { gold: 3150, stone: 700, wisdom: 120 }, requires: ['democracy'], stage: 6, effects: [{ kind: 'housing', add: 2 }, { kind: 'allProduction', mult: 1.05 }] },

  // Learning: papyrus, scrolls and wisdom
  { id: 'writing', name: 'Writing', desc: 'Papyrus workshops press 50% more sheets.', branch: 'learning', tier: 1, cost: { gold: 130, wood: 80 }, requires: [], stage: 2, effects: [{ kind: 'production', building: 'papermaker', mult: 1.5 }] },
  { id: 'inkRecipes', name: 'Ink Recipes', desc: 'Better soot ink: scriptoria copy 30% more scrolls.', branch: 'learning', tier: 2, cost: { gold: 340, oil: 35 }, requires: ['writing'], stage: 4, effects: [{ kind: 'production', building: 'scriptorium', mult: 1.3 }] },
  { id: 'philosophy', name: 'Philosophy', desc: 'All buildings produce 10% more.', branch: 'learning', tier: 3, cost: { gold: 880, wisdom: 35 }, requires: ['inkRecipes'], stage: 4, effects: [{ kind: 'allProduction', mult: 1.1 }] },
  { id: 'mathematics', name: 'Mathematics', desc: 'Schools and the Academy produce 50% more wisdom.', branch: 'learning', tier: 4, cost: { gold: 1400, wisdom: 70 }, requires: ['philosophy'], stage: 5, effects: [{ kind: 'production', building: 'school', mult: 1.5 }, { kind: 'production', building: 'academy', mult: 1.5 }] },
  { id: 'library', name: 'Great Library', desc: 'Scriptoria copy 50% more scrolls and papyrus sells for 50% more.', branch: 'learning', tier: 5, cost: { gold: 2450, scrolls: 140, wisdom: 110 }, requires: ['mathematics'], stage: 6, effects: [{ kind: 'production', building: 'scriptorium', mult: 1.5 }, { kind: 'price', res: 'paper', mult: 1.5 }] },
];
