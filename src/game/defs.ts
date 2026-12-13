// Static game data: resources, resource nodes, buildings and island stages.

export type ResourceId =
  | 'wood'
  | 'stone'
  | 'fish'
  | 'figs'
  | 'grain'
  | 'bread'
  | 'olives'
  | 'oil'
  | 'grapes'
  | 'wine'
  | 'wool'
  | 'cloth'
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
  | 'orchard'
  | 'mill'
  | 'olivegrove'
  | 'vineyard'
  | 'fold'
  | 'oilpress'
  | 'winery'
  | 'weaver'
  | 'sawmill'
  | 'kiln'
  | 'harbor'
  | 'storehouse'
  | 'barracks'
  | 'mine'
  | 'papermaker'
  | 'foundry'
  | 'scriptorium'
  | 'school'
  | 'academy'
  | 'theater'
  | 'baths'
  | 'greatTemple'
  | 'lighthouse'
  | 'sanctuary'
  | 'cypresses'
  | 'shrine'
  | 'fountain'
  | 'statue'
  | 'flowers'
  | 'pergola'
  | 'exedra'
  | 'sundial'
  | 'mosaic'
  | 'tholos';
export type Cost = Partial<Record<ResourceId, number>>;
/** What the player can place: a building, a road, or the demolish tool. */
export type Tool = BuildingId | 'road' | 'demolish';

export const RESOURCE_IDS: ResourceId[] = [
  'wood',
  'stone',
  'fish',
  'figs',
  'grain',
  'bread',
  'olives',
  'oil',
  'grapes',
  'wine',
  'wool',
  'cloth',
  'planks',
  'terracotta',
  'ore',
  'bronze',
  'paper',
  'scrolls',
  'wisdom',
  'gold',
];

export type ResourceGroup = 'core' | 'food' | 'raw' | 'crafted';
export const RESOURCE_GROUPS: { id: Exclude<ResourceGroup, 'core'>; name: string }[] = [
  { id: 'food', name: 'Food' },
  { id: 'raw', name: 'Raw materials' },
  { id: 'crafted', name: 'Crafted goods' },
];

export interface ResourceDef {
  name: string;
  /** Value of one unit in drachmae, which trade partners' prices are multiples of (0 = not traded). */
  price: number;
  /** core: always in the top bar; the others are listed in the Goods panel. */
  group: ResourceGroup;
  /** Citizens eat it. */
  edible?: boolean;
  /** Not a good that is carried around (knowledge). */
  intangible?: boolean;
  /** Island stage (0-based) from which it shows in the resource bar. */
  stage?: number;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  wood: { name: 'Wood', price: 1, group: 'raw' },
  stone: { name: 'Marble', price: 1.5, group: 'raw' },
  fish: { name: 'Fish', price: 1, group: 'food', edible: true },
  figs: { name: 'Figs', price: 1.5, group: 'food', edible: true },
  bread: { name: 'Bread', price: 3, group: 'food', edible: true },
  grain: { name: 'Barley', price: 1, group: 'raw' },
  olives: { name: 'Olives', price: 2, group: 'raw' },
  oil: { name: 'Olive oil', price: 10, group: 'crafted', stage: 1 },
  grapes: { name: 'Grapes', price: 2, group: 'raw', stage: 1 },
  wine: { name: 'Wine', price: 12, group: 'crafted', stage: 2 },
  wool: { name: 'Wool', price: 3, group: 'raw', stage: 1 },
  cloth: { name: 'Cloth', price: 12, group: 'crafted', stage: 2 },
  planks: { name: 'Planks', price: 4, group: 'crafted', stage: 1 },
  terracotta: { name: 'Terracotta', price: 6, group: 'crafted', stage: 3 },
  ore: { name: 'Copper ore', price: 3, group: 'raw', stage: 2 },
  bronze: { name: 'Bronze', price: 16, group: 'crafted', stage: 3 },
  paper: { name: 'Papyrus', price: 5, group: 'crafted', stage: 2 },
  scrolls: { name: 'Scrolls', price: 22, group: 'crafted', stage: 4 },
  wisdom: { name: 'Wisdom', price: 0, group: 'core', intangible: true, stage: 4 },
  gold: { name: 'Drachmae', price: 0, group: 'core' },
};

/** What citizens eat, in the order the resource list gives them. */
export const EDIBLES = RESOURCE_IDS.filter((r) => RESOURCES[r].edible);

export const NODES: Record<NodeType, { name: string; plural: string; gives: ResourceId }> = {
  tree: { name: 'Pine', plural: 'pines', gives: 'wood' },
  rock: { name: 'Marble rock', plural: 'marble rocks', gives: 'stone' },
  bush: { name: 'Fig tree', plural: 'fig trees', gives: 'figs' },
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
  /** Tiles a side of the square it stands on, an odd number: its position is the middle one. */
  size?: number;
  /** Purely ornamental: no workers, no road needed, never shows a status. */
  decor?: boolean;
  /** Happiness it gives (or takes from) the cottages within `radius` tiles, in percent. */
  mood?: { amount: number; radius: number };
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
    mood: { amount: 20, radius: 4 },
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
    desc: 'Grows barley. A mill turns it into bread to feed your people. Needs grass.',
    stage: 0,
    cost: { wood: 15, stone: 5 },
    workers: 1,
    produces: { grain: 0.45 },
    placement: 'grass',
    buildable: true,
  },
  fishery: {
    name: 'Fishing Hut',
    desc: 'Catches fish. Build on the coast.',
    stage: 0,
    cost: { wood: 18 },
    workers: 1,
    produces: { fish: 0.6 },
    placement: 'coast',
    buildable: true,
  },
  orchard: {
    name: 'Fig Orchard',
    desc: 'Sweet figs, eaten fresh or dried in the sun. Needs grass.',
    stage: 0,
    cost: { wood: 15, stone: 5 },
    workers: 1,
    produces: { figs: 0.35 },
    placement: 'grass',
    buildable: true,
  },
  mill: {
    name: 'Mill',
    desc: 'A donkey turns the millstone, and the flour is baked into bread in the oven next door.',
    stage: 0,
    cost: { wood: 25, stone: 15 },
    workers: 2,
    consumes: { grain: 0.6 },
    produces: { bread: 0.6 },
    placement: 'land',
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
  vineyard: {
    name: 'Vineyard',
    desc: 'Rows of vines on wooden stakes, heavy with grapes. Needs grass.',
    stage: 1,
    cost: { wood: 30, stone: 10 },
    workers: 1,
    produces: { grapes: 0.35 },
    placement: 'grass',
    buildable: true,
  },
  fold: {
    name: 'Sheepfold',
    desc: 'A stone pen where shepherds raise sheep for their wool. Needs grass.',
    stage: 1,
    cost: { wood: 30, stone: 15 },
    workers: 1,
    produces: { wool: 0.25 },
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
  winery: {
    name: 'Winery',
    desc: 'Grapes are trodden in a stone vat and the must ferments in sealed jars.',
    stage: 2,
    cost: { wood: 30, stone: 30, planks: 10 },
    workers: 2,
    consumes: { grapes: 0.6 },
    produces: { wine: 0.2 },
    placement: 'land',
    buildable: true,
  },
  weaver: {
    name: 'Weaver',
    desc: 'Spins wool and weaves it into cloth on a loom hung with clay weights.',
    stage: 2,
    cost: { planks: 25, stone: 20 },
    workers: 2,
    consumes: { wool: 0.4 },
    produces: { cloth: 0.15 },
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
    mood: { amount: -15, radius: 3 },
    buildable: true,
  },
  harbor: {
    name: 'Harbor',
    desc: 'Sells and buys goods with the ports you trade with (the Trade button at the top). Build on the coast, facing the open sea.',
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
  barracks: {
    name: 'Barracks',
    desc: 'Hoplites live and drill here, ready to defend the island. Each soldier is a citizen, fed with extra bread rations.',
    stage: 2,
    cost: { stone: 50, planks: 25, gold: 120 },
    workers: 4,
    consumes: { bread: 0.05 },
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
    mood: { amount: -20, radius: 3 },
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
  theater: {
    name: 'Theatre',
    desc: 'Tragedies by day, comedies by dusk: cottages far around are happier for it. Feasts for the whole town are held here.',
    stage: 4,
    cost: { stone: 160, planks: 60, gold: 600 },
    workers: 2,
    placement: 'land',
    mood: { amount: 35, radius: 7 },
    buildable: true,
  },
  baths: {
    name: 'Baths',
    desc: 'Warm pools under a dome, heated with wood. They cheer the quarters far from the Agora and its temples.',
    stage: 3,
    cost: { stone: 70, terracotta: 25, planks: 20 },
    workers: 1,
    consumes: { wood: 0.15 },
    placement: 'land',
    mood: { amount: 30, radius: 4 },
    buildable: true,
  },
  greatTemple: {
    name: 'Great Temple',
    desc: 'A temple of marble, bronze and gold for the goddess of the city, the greatest work of your people. It rises in five phases. Needs a clear site of 3 × 3 tiles.',
    stage: 6,
    cost: { wood: 200, stone: 200, gold: 1000 },
    workers: 8,
    placement: 'land',
    maxCount: 1,
    size: 3,
    mood: { amount: 40, radius: 9 },
    buildable: true,
  },
  lighthouse: {
    name: 'Beacon Tower',
    desc: 'Its fire guides merchant ships: harbors trade 50% faster. Build on the coast, facing the open sea. Only one.',
    stage: 5,
    cost: { terracotta: 60, bronze: 20, gold: 500 },
    workers: 1,
    placement: 'coast',
    openSea: true,
    maxCount: 1,
    buildable: true,
  },
  sanctuary: {
    name: 'Sanctuary',
    desc: 'An altar under a sacred oak, tended by a priestess. Here you make offerings to the gods for their boons (the Gods button at the top). Only one.',
    stage: 1,
    cost: { wood: 40, stone: 60, gold: 100 },
    workers: 1,
    placement: 'land',
    maxCount: 1,
    mood: { amount: 25, radius: 4 },
    buildable: true,
  },
  cypresses: {
    name: 'Cypress Garden',
    desc: 'A grove of tall cypresses. Cottages nearby are happier for the shade.',
    stage: 0,
    cost: { wood: 8 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 10, radius: 2 },
    buildable: true,
  },
  shrine: {
    name: 'Roadside Shrine',
    desc: 'A stone pillar to Hermes, guardian of travellers, with offerings at its foot. It comforts the cottages nearby.',
    stage: 0,
    cost: { stone: 15 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 10, radius: 2 },
    buildable: true,
  },
  fountain: {
    name: 'Fountain',
    desc: 'Spring water pours from a lion head into a marble basin. A pleasure for every cottage nearby.',
    stage: 2,
    cost: { stone: 40, planks: 10 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 25, radius: 3 },
    buildable: true,
  },
  statue: {
    name: 'Bronze Statue',
    desc: 'A hero cast in bronze on a marble plinth, the pride of the cottages around it.',
    stage: 3,
    cost: { stone: 30, bronze: 10 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 25, radius: 3 },
    buildable: true,
  },
  flowers: {
    name: 'Flower Garden',
    desc: 'Beds of roses, crocuses and violets around a marble urn. A little joy for the cottages nearby.',
    stage: 0,
    cost: { wood: 10, stone: 6 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 10, radius: 2 },
    buildable: true,
  },
  pergola: {
    name: 'Vine Pergola',
    desc: 'Grapes hang from the beams, and neighbours meet in the shade below.',
    stage: 1,
    cost: { planks: 12 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 15, radius: 2 },
    buildable: true,
  },
  exedra: {
    name: 'Exedra',
    desc: 'A curved marble bench under an old olive tree, for long talks at sunset.',
    stage: 2,
    cost: { stone: 45 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 15, radius: 2 },
    buildable: true,
  },
  sundial: {
    name: 'Sundial',
    desc: 'It tells the hours to the whole quarter: nobody is late for dinner any more.',
    stage: 3,
    cost: { stone: 40, gold: 120 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 15, radius: 3 },
    buildable: true,
  },
  mosaic: {
    name: 'Mosaic Court',
    desc: 'A dolphin leaps over the waves, made of thousands of sea pebbles.',
    stage: 4,
    cost: { stone: 30, terracotta: 25 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 20, radius: 3 },
    buildable: true,
  },
  tholos: {
    name: 'Tholos',
    desc: 'A round hall of slender columns, as elegant as the one at Delphi.',
    stage: 5,
    cost: { stone: 150, terracotta: 40, gold: 600 },
    workers: 0,
    placement: 'land',
    decor: true,
    mood: { amount: 30, radius: 4 },
    buildable: true,
  },
};

export const BUILD_ORDER: BuildingId[] = [
  'house',
  'woodcutter',
  'quarry',
  'garden',
  'fishery',
  'orchard',
  'mill',
  'olivegrove',
  'vineyard',
  'fold',
  'oilpress',
  'winery',
  'weaver',
  'sawmill',
  'kiln',
  'harbor',
  'sanctuary',
  'storehouse',
  'barracks',
  'mine',
  'papermaker',
  'foundry',
  'scriptorium',
  'school',
  'academy',
  'theater',
  'baths',
  'greatTemple',
  'lighthouse',
  'cypresses',
  'shrine',
  'fountain',
  'statue',
  'flowers',
  'pergola',
  'exedra',
  'sundial',
  'mosaic',
  'tholos',
];

// ---------------- economy ----------------

/** Food eaten per citizen per second, taken from every edible good in proportion to the stock. */
export const FOOD_PER_POP = 0.06;
/** Citizens gained per second while everyone is fed and there is room. */
export const POP_GROWTH = 0.2;
/** Happy cottages draw settlers: fully happy ones make the population grow this much faster (1 = twice as fast). Worked out every `refresh` seconds. */
export const HAPPINESS = { growthBonus: 1, refresh: 1 };
/** A feast at the theatre: goods for each citizen (at least `minGuests` of them), how long it lasts and the rest before the next in seconds, and how much more buildings make meanwhile. */
export const FEAST = {
  perGuest: { bread: 1, wine: 0.4, oil: 0.25 } as Cost,
  minGuests: 40,
  lasts: 120,
  rest: 420,
  prodMult: 1.2,
};
/** Each building of a type costs this much more than the previous one. */
export const COST_GROWTH = 1.15;
/** Citizens housed by the Agora at each stage. */
export const HALL_POP = [3, 4, 5, 6, 8, 10, 12];
/** Goods and people every island starts with, the player's and the rivals'. */
export const START_RES: Cost = { wood: 5, stone: 6, fish: 15 };
/** Seconds per step when the economy catches up on time away: longer than in play, so two hours pass in a blink, with the same earnings within a percent. */
export const CATCH_UP_STEP = 5;
export const START_POP = 2;
export const ROAD_COST: Cost = { stone: 1 };
/** Drachmae paid to the workers who tear down a road or a building. Pines and rocks are cleared for free. */
export const DEMOLISH_COST = { road: 1, building: 10 };
/** Seconds in which a building just placed can be taken back for its full price. */
export const UNDO_SECONDS = 10;
/** Speeds the player can run the island at; the first is the normal one. */
export const GAME_SPEEDS = [1, 2, 3];
/** Resources given by clearing a tree or rock with the demolish tool. */
export const CLEAR_NODE_YIELD = 5;
/**
 * Working a building by hand: a click with rested hands makes as much as the building does in `seconds`, and hands take
 * `restSeconds` to rest. Rest takes longer than the work is worth, so clicking without pause never matches one more building.
 */
export const HAND_WORK = { seconds: 1, restSeconds: 1.25 };
/** Harbors trade this much faster while the Beacon Tower burns. */
export const BEACON_SELL_MULT = 1.5;
/** Most nodes that count toward a building's output. */
export const MAX_ADJACENT_NODES = 3;

// ---------------- trade ----------------

export type PartnerId = 'coasts' | 'naukratis' | 'cyprus' | 'tyre' | 'pontus' | 'corinth';

export interface PartnerDef {
  name: string;
  desc: string;
  /** Island stage (0-based) from which a route can be opened. */
  stage: number;
  /** Paid once to open the route; nothing for a route open from the start. */
  cost: Cost;
  /** Goods it buys from the player, as multiples of the good's value; '*' covers every good not listed. */
  buys: Partial<Record<ResourceId | '*', number>>;
  /** Goods it sells to the player, as multiples of the good's value. */
  sells: Partial<Record<ResourceId, number>>;
}

/**
 * Far ports the harbors trade with. Each one pays well for a few goods and sells others.
 * Every good's lowest asking price, after the cheapest-purchase technology, stays above the best price paid for it,
 * so buying a good and selling it again never pays.
 */
export const PARTNERS: Record<PartnerId, PartnerDef> = {
  coasts: {
    name: 'Nearby coasts',
    desc: 'Fishing villages along the shore: they take any good at its plain value and sell the basics dear.',
    stage: 0,
    cost: {},
    buys: { '*': 1 },
    sells: { wood: 2, stone: 2, fish: 2, grain: 2 },
  },
  naukratis: {
    name: 'Naukratis',
    desc: 'The Greek market on the Nile: rich in barley and papyrus, thirsty for oil and wine.',
    stage: 1,
    cost: { gold: 200 },
    buys: { oil: 1.4, wine: 1.5 },
    sells: { grain: 1.4, paper: 1.5 },
  },
  cyprus: {
    name: 'Cyprus',
    desc: 'The copper island: it sells ore and bronze, and needs timber for its furnaces and ships.',
    stage: 2,
    cost: { gold: 400, planks: 40 },
    buys: { planks: 1.5, wine: 1.3, oil: 1.2 },
    sells: { ore: 1.4, bronze: 1.8 },
  },
  tyre: {
    name: 'Tyre',
    desc: 'Phoenician dyers: they buy wool, oil and figs and sell cloth dyed purple.',
    stage: 2,
    cost: { gold: 500, oil: 20 },
    buys: { wool: 1.3, oil: 1.3, figs: 1.5 },
    sells: { cloth: 1.6 },
  },
  pontus: {
    name: 'Pontus',
    desc: 'Colonies on the far shores of the Black Sea: grain and wool for wine, oil, cloth and tiles.',
    stage: 3,
    cost: { gold: 900, wine: 40 },
    buys: { wine: 1.6, oil: 1.5, terracotta: 1.5, cloth: 1.3 },
    sells: { grain: 1.3, wool: 1.6 },
  },
  corinth: {
    name: 'Corinth',
    desc: 'The great market between two seas: it pays most for bronze and scrolls, and sells sawn timber.',
    stage: 4,
    cost: { gold: 1800, bronze: 40 },
    buys: { bronze: 1.5, scrolls: 1.5, terracotta: 1.3 },
    sells: { planks: 1.8 },
  },
};
export const PARTNER_IDS = Object.keys(PARTNERS) as PartnerId[];

export type OrderMode = 'hold' | 'sell' | 'buy';

export const TRADE = {
  /** Stock limits the player steps through: harbors sell what is above it, or buy until it is reached. */
  limits: [0, 10, 25, 50, 100, 200, 500, 1000, 2000],
  /** Limit of a new sell order, and of a new buy order. */
  sellLimit: 0,
  buyLimit: 50,
};

// ---------------- requests ----------------

/** Small favours ports and citizens ask for, one at a time: goods the island already makes, for a reward. Times in seconds. */
export const REQUEST = {
  /** Island stage from which anyone asks. */
  fromStage: 1,
  /** Quiet between one request and the next, and before trying again when nobody had anything to ask. */
  every: [150, 300],
  retry: 30,
  /** Time to deliver. */
  lasts: 600,
  /** The amount is what the island makes of the good in this time, in round numbers, never less than `least`. */
  seconds: [150, 300],
  round: 5,
  least: 10,
  /** Reward as a multiple of the port's usual price, or of the good's value when the citizens ask. */
  portPays: 1.8,
  citizensPay: 0.8,
  /** Happiness a wish come true adds to every cottage, in percent, and for how long. */
  cheer: { happiness: 30, lasts: 300 },
};
/** What the citizens would do with the goods they may ask for. */
export const CITIZEN_WISHES: Partial<Record<ResourceId, string>> = {
  bread: 'for the sailors\' widows',
  figs: 'for the children\'s games',
  fish: 'for a supper on the beach',
  wine: 'for a wedding',
  oil: 'for the athletes in the gymnasium',
  cloth: 'for the robes of the goddess',
  planks: 'to mend their roofs before the rains',
  terracotta: 'to mend their roofs before the rains',
  paper: 'for a poet who cannot stop',
};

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

export type AgoraLook = 'camp' | 'megaron' | 'stoa' | 'greatStoa';

export const STAGES: StageDef[] = [
  { name: 'Camp', radius: 5.3, cost: { wood: 80, stone: 40, gold: 40 }, unlocks: '', agora: 'camp' },
  { name: 'Hamlet', radius: 7.8, cost: { planks: 40, oil: 10, wool: 15, gold: 150 }, unlocks: 'Oil Press, Carpenter, Vineyard, Sheepfold, more land', agora: 'megaron' },
  { name: 'Village', radius: 10.3, cost: { planks: 80, paper: 30, cloth: 20, wine: 20, gold: 400 }, unlocks: 'Storehouse, Barracks (raiders from rival islands start to come by sea), Copper Mine, Papyrus Workshop, Winery, Weaver, Fountain, more land', agora: 'megaron' },
  { name: 'Market Town', radius: 12.8, cost: { terracotta: 60, bronze: 20, gold: 1000 }, unlocks: 'Kiln, Foundry, Baths, Bronze Statue, more land', agora: 'stoa' },
  { name: 'Town', radius: 15.3, cost: { bronze: 50, scrolls: 30, wisdom: 25, gold: 2000 }, unlocks: 'Scriptorium, School, Theatre, more land', agora: 'stoa' },
  { name: 'City', radius: 17.8, cost: { terracotta: 150, bronze: 80, wisdom: 60, gold: 4000 }, unlocks: 'Beacon Tower, more land', agora: 'stoa' },
  { name: 'Polis', radius: 99, cost: null, unlocks: 'Academy, the Great Temple, the whole island', agora: 'greatStoa' },
];

// ---------------- the Great Temple ----------------

export interface WonderPhase {
  name: string;
  desc: string;
  cost: Cost;
  /** Seconds of work for a full crew. */
  seconds: number;
}

/** The last work of an island: finishing it wins the game. Together the phases call for the goods of every trade. */
export const WONDER: { phases: WonderPhase[] } = {
  phases: [
    { name: 'Foundations', desc: 'Three steps of marble on a bed of rubble.', cost: { stone: 400, wood: 200, bread: 120 }, seconds: 90 },
    { name: 'Colonnade', desc: 'Drum upon drum, raised by cranes and pinned with bronze.', cost: { stone: 500, planks: 200, oil: 60, bronze: 30 }, seconds: 110 },
    { name: 'Walls and roof', desc: 'The house of the goddess, under tiles and painted beams.', cost: { terracotta: 250, planks: 250, paper: 120, wine: 60 }, seconds: 110 },
    { name: 'Sculptures', desc: 'The frieze, the pediments and the deeds of the heroes.', cost: { stone: 600, bronze: 90, scrolls: 60, wisdom: 80 }, seconds: 110 },
    { name: 'The goddess', desc: 'Her statue in bronze and gold, robed by the weavers of the island.', cost: { bronze: 120, cloth: 80, oil: 60, gold: 10000 }, seconds: 120 },
  ],
};

// ---------------- raids ----------------

/** Raiders from the rival islands start to come once the island is a Village, when the Barracks unlock. */
export const RAID_START_STAGE = 2;

export const RAID = {
  /** Seconds of peace after reaching the first raided stage, to build a barracks. */
  firstDelay: 300,
  /** Seconds between one raid leaving and the next, picked at random in this range. */
  interval: [360, 600],
  /** Seconds between the sails being sighted and the landing. */
  warning: 20,
  /** Longest a raid stays ashore, in seconds, whatever it has achieved. */
  shoreTime: 90,
  /** Tiles per second raiders march inland and back. */
  speed: 0.8,
  /** Seconds the raiders' ships take to sail home after the raid. */
  sailTime: 12,
  /** Tiles per second hoplites march from the barracks to meet a band: faster than the raiders, so they catch up. */
  hopliteSpeed: 1.4,
  /** Hoplites this close to a band, in tiles, are fighting it: the band stops to face them. */
  engageRange: 0.3,
  /** Share of the enemy's strength that falls each second of fighting (one hoplite has strength 1): low enough that a battle lasts a while. */
  killRate: 0.035,
  /** Soldiers of each side who can strike at once: the rest wait in the ranks behind, so numbers win slowly, not at a stroke. */
  frontage: 3,
  /** A band breaks and runs once it is down to this share of those who landed. */
  routShare: 0.4,
  /** Tiles per second a broken band runs: slower than the hoplites chasing it. */
  fleeSpeed: 1.05,
  /** Share of the usual killing pace the hoplites keep up while chasing a band on the run. */
  pursuit: 0.6,
  /** Hoplites short of bread fight at this share of their strength. */
  hungryStrength: 0.5,
  /** Share of every stored good a full band carries off per second while pillaging, and at most in all. */
  plunderRate: 0.01,
  plunderGoal: 0.15,
  /** Seconds a band takes to set alight the building it reached. */
  burnTime: 10,
  /** Seconds the barracks take to send one more hoplite into the field while a raid goes on, to fill the place of one who fell. */
  trainTime: 6,
  /** Most raiders in one band: a larger raid lands in more places. */
  bandSize: 9,
  /** A band going to burn weighs a building's worth against the walk: each tile away counts this much against it. */
  burnReach: 0.15,
  /** Seconds before a rival strikes once the player's hoplites have sailed away, and after the player has attacked it (where the difficulty allows). */
  opportunity: 30,
  retaliation: 60,
};

/** Raiders landing, the bands they split into and the buildings each band means to burn, by the raiding island's stage. */
export const RAID_SIZE: { raiders: number; fronts: number; burns: number }[] = [
  { raiders: 0, fronts: 0, burns: 0 },
  { raiders: 0, fronts: 0, burns: 0 },
  { raiders: 4, fronts: 1, burns: 1 },
  { raiders: 7, fronts: 2, burns: 1 },
  { raiders: 11, fronts: 2, burns: 1 },
  { raiders: 15, fronts: 3, burns: 2 },
  { raiders: 20, fronts: 3, burns: 2 },
];

// ---------------- rival islands ----------------

/** What sets an island apart, chosen for a new game. Only the player's own: rivals always live on a gentle one. */
export type IslandKindId = 'gentle' | 'wooded' | 'marble' | 'volcanic' | 'windswept';

export interface IslandKind {
  id: IslandKindId;
  name: string;
  hint: string;
  /** How much more (or less) ground woods, marble and copper cover: added to the noise they grow from. */
  woods: number;
  rocks: number;
  copper: number;
  /** What the land itself gives, as a discovery would. */
  effects: TechEffect[];
}

export const ISLAND_KINDS: IslandKind[] = [
  { id: 'gentle', name: 'Gentle', hint: 'A little of everything. A good first island.', woods: 0, rocks: 0, copper: 0, effects: [] },
  { id: 'wooded', name: 'Wooded', hint: 'Deep pine woods and little marble. Woodcutters work 25% faster.', woods: 0.07, rocks: -0.1, copper: 0, effects: [{ kind: 'production', building: 'woodcutter', mult: 1.25 }] },
  { id: 'marble', name: 'Marble', hint: 'White hills and few trees. Quarries work 25% faster.', woods: -0.07, rocks: 0.08, copper: 0, effects: [{ kind: 'production', building: 'quarry', mult: 1.25 }] },
  {
    id: 'volcanic',
    name: 'Volcanic',
    hint: 'Copper everywhere and few trees. Fields and vines grow 25% more in the black soil.',
    woods: -0.07,
    rocks: 0,
    copper: 0.08,
    effects: [{ kind: 'production', building: 'garden', mult: 1.25 }, { kind: 'production', building: 'vineyard', mult: 1.25 }],
  },
  {
    id: 'windswept',
    name: 'Windswept',
    hint: 'Thin soil, fair winds: fields grow 25% less, harbors ship 40% more and routes cost half.',
    woods: -0.03,
    rocks: 0,
    copper: 0,
    effects: [{ kind: 'production', building: 'garden', mult: 0.75 }, { kind: 'sell', mult: 1.4 }, { kind: 'routeCost', mult: 0.5 }],
  },
];
/** Saves from before the kinds are all gentle islands. */
export const DEFAULT_KIND: IslandKindId = 'gentle';

/** Goals nobody has to reach: done once on an island, kept for good in the player's list. */
export type FeatId = 'temple' | 'conquest' | 'swift' | 'compact' | 'crowd' | 'joy' | 'feasts' | 'wishes' | 'ports' | 'boons' | 'scholar';
export const FEATS: { id: FeatId; name: string; desc: string; need: number }[] = [
  { id: 'temple', name: 'House of the goddess', desc: 'Finish the Great Temple.', need: 1 },
  { id: 'conquest', name: 'Master of the sea', desc: 'Annex every rival island.', need: 1 },
  { id: 'swift', name: 'Swift as Hermes', desc: 'Become a Polis within 40 minutes of play.', need: 1 },
  { id: 'compact', name: 'Nothing in excess', desc: 'Become a Polis with at most 75 buildings. Ornaments do not count.', need: 1 },
  { id: 'crowd', name: 'Full squares', desc: 'Have 300 citizens.', need: 300 },
  { id: 'joy', name: 'The good life', desc: 'Bring a town of 100 citizens or more to 75% happiness, without a feast.', need: 75 },
  { id: 'feasts', name: 'Friend of Dionysus', desc: 'Hold 5 feasts.', need: 5 },
  { id: 'wishes', name: 'A word kept', desc: 'Deliver 10 requests.', need: 10 },
  { id: 'ports', name: 'Every port of call', desc: 'Trade with all the ports.', need: 1 },
  { id: 'boons', name: 'Beloved of the gods', desc: 'Earn 12 boons.', need: 12 },
  { id: 'scholar', name: 'Know thyself', desc: 'Make every discovery open to one island.', need: 1 },
];
/** Minutes and buildings the swift and the compact Polis may take, and the citizens a happy town must have. */
export const FEAT_LIMITS = { polisMinutes: 40, polisBuildings: 75, happyTown: 100 };

/** How many rival islands share the sea with the player's, chosen for a new game. */
export type GameModeId = 'solo' | 'vs1' | 'vs2' | 'vs3';

export const GAME_MODES: { id: GameModeId; name: string; rivals: number; hint: string }[] = [
  { id: 'solo', name: 'Solo', rivals: 0, hint: 'Your island alone at sea. It keeps working while you are away.' },
  { id: 'vs1', name: '1 rival', rivals: 1, hint: 'One rival island grows by your own rules. Time stops while you are away.' },
  { id: 'vs2', name: '2 rivals', rivals: 2, hint: 'Two rival islands grow by your own rules. Time stops while you are away.' },
  { id: 'vs3', name: '3 rivals', rivals: 3, hint: 'Three rival islands grow by your own rules. Time stops while you are away.' },
];
export const DEFAULT_MODE: GameModeId = 'solo';
/** Saves from before the modes always had three rivals. */
export const OLD_SAVE_MODE: GameModeId = 'vs3';

export type DifficultyId = 'peaceful' | 'easy' | 'normal' | 'hard';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  hint: string;
  /** Whether the rivals send raiders at all. */
  raids: boolean;
  /** Stages the strongest rival may stand ahead of the player (negative: behind). */
  lead: number;
  /** Share of their usual output the rivals' buildings make. */
  output: number;
  /** Raiders in each raid, and time between raids. */
  raidSize: number;
  raidInterval: number;
  /** Strength a raid brings against the player's whole army (hoplites times their strength): the rivals size their raids to it. */
  threat: number;
  /** Rivals strike while the player's hoplites are away, and pay back the player's attacks. */
  cunning: boolean;
  /** Size of the rivals' garrisons. */
  garrison: number;
  /** How likely the rivals are to choose each kind of attack. */
  attacks: Record<AttackKind, number>;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: 'peaceful', name: 'Peaceful', hint: 'The rival islands grow, but never attack you.', raids: false, lead: -1, output: 0.8, raidSize: 0, raidInterval: 1, threat: 0, cunning: false, garrison: 0.8, attacks: { raid: 1, destroy: 0, conquest: 0 } },
  { id: 'easy', name: 'Easy', hint: 'Rivals stay a stage behind you and never try to conquer you. Smaller attacks, further apart.', raids: true, lead: -1, output: 0.8, raidSize: 0.75, raidInterval: 1.35, threat: 0.45, cunning: false, garrison: 0.8, attacks: { raid: 0.7, destroy: 0.3, conquest: 0 } },
  { id: 'normal', name: 'Normal', hint: 'The strongest rival keeps pace with your island. Rivals size their attacks to your army, and strike while your hoplites are away.', raids: true, lead: 0, output: 1, raidSize: 1, raidInterval: 1, threat: 0.75, cunning: true, garrison: 1, attacks: { raid: 0.5, destroy: 0.3, conquest: 0.2 } },
  { id: 'hard', name: 'Hard', hint: 'The strongest rival grows a stage ahead of you. Bigger attacks, more often, more of them out to conquer, and stronger garrisons.', raids: true, lead: 1, output: 1.3, raidSize: 1.3, raidInterval: 0.75, threat: 1.05, cunning: true, garrison: 1.4, attacks: { raid: 0.4, destroy: 0.3, conquest: 0.3 } },
];
export const DEFAULT_DIFFICULTY: DifficultyId = 'normal';

export const RIVAL = {
  /** Names the rival islands are given from, and the colours of their flags. */
  names: ['Melanthos', 'Korythos', 'Argyra', 'Pelagia', 'Skotia', 'Drakonis'],
  colors: ['#b8402f', '#6d4a8f', '#2f6f73'],
  /** Distance of each rival's centre from the player's island centre, in tiles: close enough that the two islands grow until they meet. */
  distance: 36,
  /** Stages each rival stays below the strongest one: the first is the strongest. */
  offsets: [0, -1, -1],
  /** Stage at which a rival's land and the player's meet, once both have reached it: from then they share a walled border. */
  borderStage: 5,
  /** Hoplites a rival keeps barracks for at each of its stages, at Normal difficulty. */
  army: [0, 0, 5, 8, 12, 17, 24],
  /** Most raiders a rival can send at each of its stages, however strong the player's army. */
  maxRaiders: [0, 0, 8, 14, 22, 32, 44],
  /** Seconds a rival takes to arm one more defender while it is attacked, at each of its stages. */
  drillTime: [20, 12, 9, 7, 5, 3.5, 2.8],
};

/** How a rival's governor runs its town (see rivalAI.ts). */
export const RIVAL_AI = {
  /** Seconds between its decisions. */
  thinkTime: 2,
  /** Clicks a second it gathers by hand while its island is below this stage, as a player does early on. */
  clicks: 1,
  handStages: 2,
  /** Goods it keeps in store for building, once each good is known. */
  reserve: { wood: 60, stone: 50, planks: 30 } as Cost,
  /** Seconds of food it keeps for its people; units of each input it keeps for its workshops. */
  foodSeconds: 90,
  inputStock: 30,
  /** Its harbors sell a good only once it has this much beyond what it keeps. */
  sellMargin: 5,
  /** Food a second it means to make beyond what a full town eats, so that the town can grow. */
  foodSurplus: 0.1,
  /** It builds more makers of a good it will not have within this many seconds at its present pace. */
  horizon: 90,
  /** Units a second below which it counts a good as not coming in at all. */
  flowing: 0.01,
  /** Seconds it lets a new maker get going before it builds another of the same good. */
  settleTime: 25,
  /** Links of a production chain it follows back to find what to build first. */
  chainDepth: 4,
  /** It builds another harbor once its harbors ship this share of what they could. */
  busyHarbors: 0.9,
  /** It builds a storehouse once this many buildings haul their goods further than is free. */
  farBuildings: 4,
  /** At most one storehouse for this many buildings. */
  storeEvery: 12,
  /** One ornament for this many buildings, when nothing else is wanted. */
  decorEvery: 8,
  /** Tiles a site is worth less for each street tile to pave to it, and more for each tree, rock or vein beside it. */
  roadWeight: 0.6,
  nodeWeight: 2,
};

// ---------------- attacks ----------------

/** Raid: carry off goods. Destroy: burn buildings. Conquest: take the agora (the player annexes the island; a rival forces a tribute). */
export type AttackKind = 'raid' | 'destroy' | 'conquest';

export const ATTACK_KINDS: Record<AttackKind, { name: string; verb: string; desc: string }> = {
  raid: { name: 'Raid', verb: 'raid', desc: 'Carry off drachmae and goods.' },
  destroy: { name: 'Destroy', verb: 'lay waste to', desc: 'Burn buildings and set the island back.' },
  conquest: { name: 'Conquest', verb: 'conquer', desc: 'Take the agora and annex the island: its land, roads and buildings become yours.' },
};

/** What each kind of enemy attack on the player's island goes after. */
export const ENEMY_ATTACK: Record<AttackKind, { plunder: number; burns: (size: number) => number }> = {
  raid: { plunder: 0.18, burns: () => 0 },
  destroy: { plunder: 0.03, burns: (size) => size * 2 + 1 },
  conquest: { plunder: 0, burns: () => 0 },
};

/** A rival tries to conquer only from this stage on, and only when it stands at most this far below the player. */
export const CONQUEST_MIN_STAGE = 3;
export const CONQUEST_MAX_GAP = 1;

export const TRIBUTE = {
  /** Seconds an attacker must hold an undefended agora to take it (a rival then imposes a tribute; the player annexes the island). */
  holdTime: 15,
  /** Drachmae a second the player pays a rival that conquered them, by the player's stage, and for how long. */
  paid: [0, 0, 1, 2, 3, 5, 8],
  paidTime: 600,
};

export const EXPEDITION = {
  /** Tiles per second: warships, and hoplites marching overland to the rival. */
  shipSpeed: 1.6,
  marchSpeed: 1,
  /** Most hoplites in a squad: an army lands as several squads, each going its own way through the town. Defenders gather in squads as large. */
  squadSize: 8,
  /** Tiles per second hoplites and defenders move through the town. */
  fieldSpeed: 1.2,
  /** Squads this close, in tiles, lock in battle; hoplites turn on defenders this near instead of going about their task. */
  engageRange: 1.1,
  aggroRange: 3,
  /** Share of the enemy's strength that falls each second of fighting, struck by the front ranks only (RAID.frontage). */
  killRate: 0.06,
  /** Defenders fight this much harder within this many tiles of their agora. */
  citadel: 1.8,
  citadelRadius: 2.5,
  /** Against a conquest the whole town takes up arms: the rival keeps arming men until it has this many times its garrison in the field. */
  levy: 1.5,
  /** New defenders gather under cover and sally out together once there are this many: a lone recruit would only be cut down. */
  sally: 4,
  /** Seconds the hoplites must hold the agora, with no defender left within `holdRadius` tiles, to take the island. */
  holdTime: 35,
  holdRadius: 1.6,
  /** Longest the hoplites stay ashore before falling back to the ships, in seconds. */
  maxTime: 180,
  /** A raid strips this many buildings (stores first), taking this long at each. */
  lootSites: 5,
  lootTime: 6,
  /** A destroy burns this share of the town's buildings (within these bounds), each taking this long. */
  burnShare: 0.15,
  burnGoal: [3, 14],
  burnTime: 8,
  /** Seconds the ruins of a burned building stand before the rival can build on the tile again. */
  ruinTime: 300,
  /** Share of every good in a rival's stores a raid carries off when it strips all the buildings it came for. */
  plunder: 0.2,
  /** Seconds hoplites home from an expedition tend their wounds before they can defend the island or set out again. */
  restTime: 90,
};

// ---------------- technology tree ----------------

export type TechEffect =
  | { kind: 'click'; mult: number }
  | { kind: 'production'; building: BuildingId; mult: number }
  | { kind: 'allProduction'; mult: number }
  /** Goods harbors ship each second, sold or bought. */
  | { kind: 'sell'; mult: number }
  /** Price of the goods bought from trade partners. */
  | { kind: 'buyPrice'; mult: number }
  /** Cost of opening a trade route. */
  | { kind: 'routeCost'; mult: number }
  | { kind: 'housing'; add: number }
  | { kind: 'transport'; tier: number }
  /** Value of one good, which every partner's price for it follows. */
  | { kind: 'price'; res: ResourceId; mult: number }
  /** Food eaten per citizen. */
  | { kind: 'foodUse'; mult: number }
  /** Speed of population growth. */
  | { kind: 'growth'; mult: number }
  /** Extra road tiles carriers walk before output starts to drop. */
  | { kind: 'haulFree'; add: number }
  /** Cost of every building. */
  | { kind: 'buildCost'; mult: number }
  /** Fighting strength of each hoplite. */
  | { kind: 'soldierStrength'; mult: number }
  /** Goods raiders carry off. */
  | { kind: 'raidLoot'; mult: number }
  /** Time between raids. */
  | { kind: 'raidInterval'; mult: number }
  | { kind: 'reinforce'; mult: number }
  /** Time hoplites home from an expedition rest before they can fight again. */
  | { kind: 'hopliteRest'; mult: number }
  /** Speed at which the rival islands grow. */
  | { kind: 'rivalOutput'; mult: number }
  /** Speed of the player's warships. */
  | { kind: 'fleetSpeed'; mult: number }
  /** Loot brought home by the player's expeditions. */
  | { kind: 'expeditionLoot'; mult: number }
  /** Drachmae paid for goods delivered on request. */
  | { kind: 'requestPay'; mult: number }
  /** A second good a building makes beside its own, per second at full work. */
  | { kind: 'byproduct'; building: BuildingId; res: ResourceId; rate: number }
  /** Happiness of every cottage, in percent, whatever stands around it. */
  | { kind: 'mood'; add: number }
  /** Happiness no cottage can go beyond, in percent. */
  | { kind: 'moodCap'; max: number }
  /** Output of every building, growing with the town's happiness up to `max` more. */
  | { kind: 'happyOutput'; max: number }
  /** Output of a crop with a different crop beside it. */
  | { kind: 'companions'; building: BuildingId; mult: number }
  /** Crops and flocks may stand on sand. */
  | { kind: 'sandFarms' }
  /** Feasts: how long they last, and the rest after them. */
  | { kind: 'feast'; lasts: number; rest: number }
  /** Speed of the work on the Great Temple. */
  | { kind: 'wonderSpeed'; mult: number }
  /** Goods the gods ask as offerings for their boons. */
  | { kind: 'offeringCost'; mult: number };

export type TechBranch = 'crafts' | 'farming' | 'sea' | 'transport' | 'civic' | 'learning' | 'household' | 'war';
export const TECH_BRANCHES: { id: TechBranch; name: string }[] = [
  { id: 'crafts', name: 'Crafts' },
  { id: 'farming', name: 'Farming' },
  { id: 'sea', name: 'Sea & trade' },
  { id: 'transport', name: 'Transport' },
  { id: 'civic', name: 'Civic life' },
  { id: 'learning', name: 'Learning' },
  { id: 'household', name: 'Household' },
  { id: 'war', name: 'Warfare' },
];

export interface TechDef {
  id: string;
  name: string;
  desc: string;
  branch: TechBranch;
  /** Column in the tree (0 = first). */
  tier: number;
  cost: Cost;
  /** Discoveries needed first; the twin of one does as well. */
  requires: string[];
  /** The other half of a choice, in the same branch and tier: discovering one closes the other for good. */
  twin?: string;
  /** Island stage (0-based) needed before it can be researched. */
  stage: number;
  effects: TechEffect[];
}

/**
 * One discovery per branch and tier, or two to choose between (`twin`). Early tiers cost drachmae and basic goods, later ones need
 * the goods of each stage, and the last ones need wisdom from schools.
 */
export const TECHS: TechDef[] = [
  // Crafts: gathering, marble, copper and bronze
  { id: 'bronzeTools', name: 'Bronze Tools', desc: 'Each click on a tree, rock or bush gathers twice as much.', branch: 'crafts', tier: 0, cost: { gold: 15 }, requires: [], stage: 0, effects: [{ kind: 'click', mult: 2 }] },
  { id: 'ironTools', name: 'Iron Tools', desc: 'Each click gathers twice as much again. Woodcutters work 20% faster.', branch: 'crafts', tier: 1, cost: { gold: 80, stone: 40 }, requires: ['bronzeTools'], stage: 0, effects: [{ kind: 'click', mult: 2 }, { kind: 'production', building: 'woodcutter', mult: 1.2 }] },
  { id: 'masonry', name: 'Masonry', desc: 'Quarries cut 50% more marble.', branch: 'crafts', tier: 2, cost: { gold: 340, planks: 35 }, requires: ['ironTools'], stage: 1, effects: [{ kind: 'production', building: 'quarry', mult: 1.5 }] },
  { id: 'deepShafts', name: 'Deep Shafts', desc: 'Timbered galleries through the living rock: copper mines dig 20% more ore, and bring up marble too.', branch: 'crafts', tier: 3, cost: { gold: 660, planks: 90 }, requires: ['masonry'], stage: 2, effects: [{ kind: 'production', building: 'mine', mult: 1.2 }, { kind: 'byproduct', building: 'mine', res: 'stone', rate: 0.15 }] },
  { id: 'bronzeCasting', name: 'Bronze Casting', desc: 'Foundries cast 50% more bronze.', branch: 'crafts', tier: 4, cost: { gold: 1100, ore: 170 }, requires: ['deepShafts'], twin: 'slagTiles', stage: 3, effects: [{ kind: 'production', building: 'foundry', mult: 1.5 }] },
  { id: 'slagTiles', name: 'Shared Furnaces', desc: 'Potters fire their tiles in the heat of the foundries: each foundry also makes terracotta.', branch: 'crafts', tier: 4, cost: { gold: 1100, stone: 260 }, requires: ['deepShafts'], twin: 'bronzeCasting', stage: 3, effects: [{ kind: 'byproduct', building: 'foundry', res: 'terracotta', rate: 0.2 }] },
  { id: 'lostWax', name: 'Lost-Wax Casting', desc: 'Fine bronze statuettes: bronze is worth 50% more, kilns fire 30% more.', branch: 'crafts', tier: 5, cost: { gold: 2450, bronze: 110, wisdom: 70 }, requires: ['bronzeCasting'], stage: 4, effects: [{ kind: 'price', res: 'bronze', mult: 1.5 }, { kind: 'production', building: 'kiln', mult: 1.3 }] },

  // Farming: food, olives and oil
  { id: 'plough', name: 'Plough', desc: 'Barley fields grow 25% more.', branch: 'farming', tier: 0, cost: { gold: 30 }, requires: [], stage: 0, effects: [{ kind: 'production', building: 'garden', mult: 1.25 }] },
  { id: 'grafting', name: 'Olive Grafting', desc: 'Olive groves yield 25% more.', branch: 'farming', tier: 1, cost: { gold: 100, wood: 50 }, requires: ['plough'], stage: 0, effects: [{ kind: 'production', building: 'olivegrove', mult: 1.25 }] },
  { id: 'screwPress', name: 'Screw Press', desc: 'Oil presses work 50% faster.', branch: 'farming', tier: 2, cost: { gold: 430, planks: 50 }, requires: ['grafting'], stage: 1, effects: [{ kind: 'production', building: 'oilpress', mult: 1.5 }] },
  { id: 'irrigation', name: 'Irrigation', desc: 'Channels from the springs: barley fields and olive groves grow 30% more.', branch: 'farming', tier: 3, cost: { gold: 660, stone: 180 }, requires: ['screwPress'], twin: 'terraces', stage: 2, effects: [{ kind: 'production', building: 'garden', mult: 1.3 }, { kind: 'production', building: 'olivegrove', mult: 1.3 }] },
  { id: 'terraces', name: 'Beach Terraces', desc: 'Soil carried to the shore: every crop, and sheepfolds too, can stand on sand.', branch: 'farming', tier: 3, cost: { gold: 660, stone: 180 }, requires: ['screwPress'], twin: 'irrigation', stage: 2, effects: [{ kind: 'sandFarms' }] },
  { id: 'cropRotation', name: 'Companion Crops', desc: 'Barley fields grow 80% more beside an olive grove, an orchard or a vineyard.', branch: 'farming', tier: 4, cost: { gold: 840, wisdom: 30 }, requires: ['irrigation'], stage: 4, effects: [{ kind: 'companions', building: 'garden', mult: 1.8 }] },
  { id: 'granaries', name: 'Granaries', desc: 'Grain kept dry in sealed jars: people eat 25% less food.', branch: 'farming', tier: 5, cost: { gold: 1750, terracotta: 180, wisdom: 70 }, requires: ['cropRotation'], stage: 5, effects: [{ kind: 'foodUse', mult: 0.75 }] },

  // Sea & trade: fishing, harbors and prices
  { id: 'coinage', name: 'Coinage', desc: 'Harbors ship 25% more goods, sold or bought.', branch: 'sea', tier: 0, cost: { gold: 40 }, requires: [], stage: 0, effects: [{ kind: 'sell', mult: 1.25 }] },
  { id: 'fishingNets', name: 'Fishing Nets', desc: 'Fishing huts catch 50% more fish.', branch: 'sea', tier: 1, cost: { gold: 80, wood: 50 }, requires: ['coinage'], stage: 0, effects: [{ kind: 'production', building: 'fishery', mult: 1.5 }] },
  { id: 'merchantShips', name: 'Merchant Ships', desc: 'Harbors ship 25% more goods, and new trade routes cost half.', branch: 'sea', tier: 2, cost: { gold: 260, planks: 50 }, requires: ['fishingNets'], stage: 1, effects: [{ kind: 'sell', mult: 1.25 }, { kind: 'routeCost', mult: 0.5 }] },
  { id: 'tradeLeague', name: 'Trade League', desc: 'Harbors ship 50% more goods, and partners sell to you 15% cheaper.', branch: 'sea', tier: 3, cost: { gold: 1300, oil: 45 }, requires: ['merchantShips'], twin: 'colony', stage: 3, effects: [{ kind: 'sell', mult: 1.5 }, { kind: 'buyPrice', mult: 0.85 }] },
  { id: 'colony', name: 'Colony', desc: 'A daughter city over the sea sends free wood and copper ore to each harbor.', branch: 'sea', tier: 3, cost: { gold: 1300, bread: 120 }, requires: ['merchantShips'], twin: 'tradeLeague', stage: 3, effects: [{ kind: 'byproduct', building: 'harbor', res: 'wood', rate: 0.5 }, { kind: 'byproduct', building: 'harbor', res: 'ore', rate: 0.2 }] },
  { id: 'stampedAmphorae', name: 'Stamped Amphorae', desc: 'Trusted seals on every jar: olive oil and terracotta are worth 20% more, and requests pay 50% more.', branch: 'sea', tier: 4, cost: { gold: 1400, terracotta: 110, wisdom: 30 }, requires: ['tradeLeague'], stage: 4, effects: [{ kind: 'price', res: 'oil', mult: 1.2 }, { kind: 'price', res: 'terracotta', mult: 1.2 }, { kind: 'requestPay', mult: 1.5 }] },
  { id: 'astronomy', name: 'Astronomy', desc: 'Sailors steer by the stars: harbors ship 30% more goods.', branch: 'sea', tier: 5, cost: { gold: 2800, wisdom: 140 }, requires: ['stampedAmphorae', 'mathematics'], stage: 5, effects: [{ kind: 'sell', mult: 1.3 }] },

  // Transport: carriers and roads
  { id: 'packDonkeys', name: 'Pack Donkeys', desc: 'Donkeys carry the goods: long hauls lose less.', branch: 'transport', tier: 0, cost: { gold: 35 }, requires: [], stage: 0, effects: [{ kind: 'transport', tier: 1 }] },
  { id: 'waystations', name: 'Waystations', desc: 'Rest stops for carriers: 3 more road tiles before long hauls lose output.', branch: 'transport', tier: 1, cost: { gold: 120, wood: 80 }, requires: ['packDonkeys'], stage: 0, effects: [{ kind: 'haulFree', add: 3 }] },
  { id: 'wheel', name: 'Ox Carts', desc: 'Carts on wheels haul even more per trip.', branch: 'transport', tier: 2, cost: { gold: 310, planks: 35 }, requires: ['waystations'], stage: 1, effects: [{ kind: 'transport', tier: 2 }] },
  { id: 'pavedRoads', name: 'Paved Roads', desc: 'Stone-paved streets: 4 more road tiles before long hauls lose output.', branch: 'transport', tier: 3, cost: { gold: 660, stone: 260 }, requires: ['wheel'], stage: 2, effects: [{ kind: 'haulFree', add: 4 }] },
  { id: 'horseCarts', name: 'Horse Carts', desc: 'Fast horse carts: distance barely matters.', branch: 'transport', tier: 4, cost: { gold: 1550, oil: 55 }, requires: ['pavedRoads'], stage: 3, effects: [{ kind: 'transport', tier: 3 }] },
  { id: 'diolkos', name: 'Diolkos', desc: 'A paved trackway across the island: 3 more road tiles before long hauls lose output, and the Great Temple rises 50% faster.', branch: 'transport', tier: 5, cost: { gold: 2800, stone: 700, bronze: 100 }, requires: ['horseCarts'], stage: 5, effects: [{ kind: 'haulFree', add: 3 }, { kind: 'wonderSpeed', mult: 1.5 }] },

  // Civic life: homes, people and building
  { id: 'courtyards', name: 'Courtyard Houses', desc: 'Each cottage houses 2 more people.', branch: 'civic', tier: 0, cost: { gold: 50 }, requires: [], stage: 0, effects: [{ kind: 'housing', add: 2 }] },
  { id: 'festivals', name: 'Guest-friendship', desc: 'Every stranger is under the protection of Zeus: the population grows twice as fast.', branch: 'civic', tier: 1, cost: { gold: 100, bread: 60 }, requires: ['courtyards'], stage: 0, effects: [{ kind: 'growth', mult: 2 }] },
  { id: 'wells', name: 'Public Wells', desc: 'Each cottage houses 2 more people.', branch: 'civic', tier: 2, cost: { gold: 340, stone: 70 }, requires: ['festivals'], twin: 'sacredGroves', stage: 2, effects: [{ kind: 'housing', add: 2 }] },
  { id: 'sacredGroves', name: 'Sacred Groves', desc: 'Shade, springs and altars among the houses: every cottage is 25% happier.', branch: 'civic', tier: 2, cost: { gold: 340, wood: 140 }, requires: ['festivals'], twin: 'wells', stage: 2, effects: [{ kind: 'mood', add: 25 }] },
  { id: 'guilds', name: 'Builders\' Guilds', desc: 'Skilled builders: every building costs 15% less.', branch: 'civic', tier: 3, cost: { gold: 770, planks: 130 }, requires: ['wells', 'masonry'], stage: 2, effects: [{ kind: 'buildCost', mult: 0.85 }] },
  { id: 'democracy', name: 'Democracy', desc: 'Citizens vote in the assembly: the happier they are, the more all buildings produce, up to 25%.', branch: 'civic', tier: 4, cost: { gold: 1700, wisdom: 55 }, requires: ['guilds', 'philosophy'], twin: 'tyranny', stage: 4, effects: [{ kind: 'happyOutput', max: 0.25 }] },
  { id: 'tyranny', name: 'Tyranny', desc: 'One man rules: all buildings produce 15% more, but happiness stops at 40%.', branch: 'civic', tier: 4, cost: { gold: 2300, bronze: 40 }, requires: ['guilds', 'philosophy'], twin: 'democracy', stage: 4, effects: [{ kind: 'allProduction', mult: 1.15 }, { kind: 'moodCap', max: 40 }] },
  { id: 'theater', name: 'Great Dionysia', desc: 'Poets compete before the whole city: feasts last twice as long, the rest after them is halved, and cottages house 2 more people.', branch: 'civic', tier: 5, cost: { gold: 3150, stone: 700, wisdom: 120 }, requires: ['democracy'], stage: 6, effects: [{ kind: 'feast', lasts: 2, rest: 0.5 }, { kind: 'housing', add: 2 }] },

  // Learning: omens, papyrus, scrolls and wisdom
  { id: 'oracle', name: 'Oracle', desc: 'A priestess reads the will of the gods in the laurel smoke: offerings at the Sanctuary cost 20% less.', branch: 'learning', tier: 0, cost: { gold: 90, olives: 30 }, requires: [], stage: 1, effects: [{ kind: 'offeringCost', mult: 0.8 }] },
  { id: 'writing', name: 'Writing', desc: 'Papyrus workshops press 50% more sheets.', branch: 'learning', tier: 1, cost: { gold: 130, wood: 80 }, requires: [], stage: 2, effects: [{ kind: 'production', building: 'papermaker', mult: 1.5 }] },
  { id: 'inkRecipes', name: 'Ink Recipes', desc: 'Better soot ink: scriptoria copy 30% more scrolls.', branch: 'learning', tier: 2, cost: { gold: 340, oil: 35 }, requires: ['writing'], stage: 4, effects: [{ kind: 'production', building: 'scriptorium', mult: 1.3 }] },
  { id: 'philosophy', name: 'Philosophy', desc: 'All buildings produce 10% more.', branch: 'learning', tier: 3, cost: { gold: 880, wisdom: 35 }, requires: ['inkRecipes'], stage: 4, effects: [{ kind: 'allProduction', mult: 1.1 }] },
  { id: 'mathematics', name: 'Mathematics', desc: 'Schools and the Academy produce 50% more wisdom.', branch: 'learning', tier: 4, cost: { gold: 1400, wisdom: 70 }, requires: ['philosophy'], stage: 5, effects: [{ kind: 'production', building: 'school', mult: 1.5 }, { kind: 'production', building: 'academy', mult: 1.5 }] },
  { id: 'library', name: 'Great Library', desc: 'Scriptoria copy 50% more scrolls and papyrus is worth 50% more.', branch: 'learning', tier: 5, cost: { gold: 2450, scrolls: 140, wisdom: 110 }, requires: ['mathematics'], twin: 'sophists', stage: 6, effects: [{ kind: 'production', building: 'scriptorium', mult: 1.5 }, { kind: 'price', res: 'paper', mult: 1.5 }] },
  { id: 'sophists', name: 'Sophists', desc: 'Teachers of eloquence, paid by the lesson: schools also earn drachmae.', branch: 'learning', tier: 5, cost: { gold: 2450, scrolls: 100, wisdom: 110 }, requires: ['mathematics'], twin: 'library', stage: 6, effects: [{ kind: 'byproduct', building: 'school', res: 'gold', rate: 2 }] },

  // Household: bread, figs, wool and cloth, wine
  { id: 'donkeyMills', name: 'Donkey Mills', desc: 'A donkey at the millstone instead of hand querns: mills grind 50% more.', branch: 'household', tier: 0, cost: { gold: 45 }, requires: [], stage: 0, effects: [{ kind: 'production', building: 'mill', mult: 1.5 }] },
  { id: 'figDrying', name: 'Sun-dried Figs', desc: 'Figs dried on rooftops keep all year: fig orchards yield 50% more.', branch: 'household', tier: 1, cost: { gold: 100, wood: 50 }, requires: ['donkeyMills'], stage: 0, effects: [{ kind: 'production', building: 'orchard', mult: 1.5 }] },
  { id: 'shears', name: 'Iron Shears', desc: 'Sheep shorn instead of plucked: sheepfolds give 50% more wool.', branch: 'household', tier: 2, cost: { gold: 340, planks: 35 }, requires: ['figDrying'], stage: 1, effects: [{ kind: 'production', building: 'fold', mult: 1.5 }] },
  { id: 'warpLoom', name: 'Warp-weighted Loom', desc: 'Taller looms with clay weights: weavers make 50% more cloth.', branch: 'household', tier: 3, cost: { gold: 660, wool: 90 }, requires: ['shears'], stage: 2, effects: [{ kind: 'production', building: 'weaver', mult: 1.5 }] },
  { id: 'symposium', name: 'Symposium', desc: 'Wine, songs and debate: wine is worth 50% more and vineyards grow 30% more.', branch: 'household', tier: 4, cost: { gold: 1400, wine: 110, wisdom: 30 }, requires: ['warpLoom'], stage: 4, effects: [{ kind: 'price', res: 'wine', mult: 1.5 }, { kind: 'production', building: 'vineyard', mult: 1.3 }] },
  { id: 'purpleDye', name: 'Purple Dye', desc: 'Dye from sea snails, worth its weight in silver: cloth is worth 60% more.', branch: 'household', tier: 5, cost: { gold: 2450, cloth: 140, wisdom: 70 }, requires: ['symposium'], stage: 5, effects: [{ kind: 'price', res: 'cloth', mult: 1.6 }] },

  // Warfare: hoplites in the barracks, the rival islands, their attacks and yours
  { id: 'envoys', name: 'Envoys', desc: 'Guest-friends on the rival islands stir up quarrels among their workers: rival buildings produce 25% less.', branch: 'war', tier: 0, cost: { gold: 160, oil: 20 }, requires: [], stage: 1, effects: [{ kind: 'rivalOutput', mult: 0.75 }] },
  { id: 'hiddenStores', name: 'Hidden Storerooms', desc: 'Goods kept in cellars and hillside caves: raiders carry off 40% less.', branch: 'war', tier: 1, cost: { gold: 220, stone: 90 }, requires: [], stage: 2, effects: [{ kind: 'raidLoot', mult: 0.6 }] },
  { id: 'phalanx', name: 'Phalanx', desc: 'Hoplites drill shoulder to shoulder behind locked shields: soldiers fight 50% stronger.', branch: 'war', tier: 2, cost: { gold: 380, bread: 60 }, requires: [], stage: 2, effects: [{ kind: 'soldierStrength', mult: 1.5 }] },
  { id: 'bronzeArmor', name: 'Bronze Armor', desc: 'Crested helmets, cuirasses and greaves: soldiers fight 50% stronger.', branch: 'war', tier: 3, cost: { gold: 900, bronze: 40 }, requires: ['phalanx'], stage: 3, effects: [{ kind: 'soldierStrength', mult: 1.5 }] },
  { id: 'strategoi', name: 'Strategoi', desc: 'Soldiers fight 30% stronger, barracks reinforce twice as fast and expeditions rest half as long.', branch: 'war', tier: 4, cost: { gold: 1500, wisdom: 40 }, requires: ['bronzeArmor', 'philosophy'], stage: 4, effects: [{ kind: 'soldierStrength', mult: 1.3 }, { kind: 'reinforce', mult: 0.5 }, { kind: 'hopliteRest', mult: 0.5 }] },
  { id: 'triremes', name: 'Trireme Patrols', desc: 'Warships with bronze rams: attacks come half as often and expeditions sail 50% faster.', branch: 'war', tier: 5, cost: { gold: 2600, planks: 300, bronze: 90 }, requires: ['strategoi'], stage: 5, effects: [{ kind: 'raidInterval', mult: 2 }, { kind: 'fleetSpeed', mult: 1.5 }] },
  { id: 'hegemony', name: 'Hegemony', desc: 'You lead a league of cities: soldiers fight 30% stronger and expeditions bring back 50% more loot.', branch: 'war', tier: 6, cost: { gold: 4000, bronze: 120, wisdom: 90 }, requires: ['triremes'], stage: 6, effects: [{ kind: 'soldierStrength', mult: 1.3 }, { kind: 'expeditionLoot', mult: 1.5 }] },
];
/** How many of them one town can make: of two twins, only one. */
export const TECHS_TO_FIND = TECHS.length - TECHS.filter((t) => t.twin).length / 2;
/** Crops that keep each other company in the fields. */
export const CROPS: ReadonlySet<BuildingId> = new Set(['garden', 'olivegrove', 'orchard', 'vineyard']);


// ---------------- boons of the gods ----------------

export type GodId = 'poseidon' | 'dionysus' | 'hermes' | 'athena' | 'hephaestus' | 'pandora';

export const GODS: { id: GodId; name: string; title: string }[] = [
  { id: 'poseidon', name: 'Poseidon', title: 'the sea' },
  { id: 'dionysus', name: 'Dionysus', title: 'wine and revels' },
  { id: 'hermes', name: 'Hermes', title: 'roads and luck' },
  { id: 'athena', name: 'Athena', title: 'wisdom and order' },
  { id: 'hephaestus', name: 'Hephaestus', title: 'the forge' },
  { id: 'pandora', name: 'Pandora', title: 'the sealed jar' },
];

export type BoonId =
  | 'seaFoam'
  | 'dolphins'
  | 'kraken'
  | 'seabed'
  | 'goats'
  | 'theatre'
  | 'maenads'
  | 'revel'
  | 'obol'
  | 'labyrinth'
  | 'thief'
  | 'sandals'
  | 'triangle'
  | 'mirror'
  | 'owl'
  | 'aegis'
  | 'salvage'
  | 'forge'
  | 'automatons'
  | 'talos'
  | 'pandora';

export interface BoonDef {
  id: BoonId;
  name: string;
  desc: string;
  god: GodId;
  /** Column in the Sanctuary window; each boon of a god needs the one before. */
  tier: number;
  /** Island stage (0-based) needed before it can be asked for. */
  stage: number;
  /** Offering laid on the altar, before the gods' growing greed (BOON.costGrowth). */
  cost: Cost;
  /** The last boon of a god: very strong, with a price of its own. */
  cursed?: boolean;
}

/** Permanent boons granted for offerings at the Sanctuary: each one bends a rule of the game rather than adding a flat bonus. */
export const BOONS: BoonDef[] = [
  { id: 'seaFoam', name: 'Sea-Foam Bricks', desc: 'Buildings set on the coast are raised from sea foam: they need no marble.', god: 'poseidon', tier: 0, stage: 1, cost: { fish: 60, wood: 40 } },
  { id: 'dolphins', name: 'Dolphin Escort', desc: 'Dolphins follow your ships into port: every 30 s each working harbor gets 12 fish.', god: 'poseidon', tier: 1, stage: 1, cost: { fish: 120, planks: 30 } },
  { id: 'kraken', name: "Kraken's Truce", desc: 'The beast of the deep spares your island, not your enemies: 1 in 5 raiders sinks with the ships before landing.', god: 'poseidon', tier: 2, stage: 2, cost: { fish: 200, oil: 40 } },
  { id: 'seabed', name: 'Rising Seabed', desc: 'The seabed rises around your island: a ring of new land a stage early, up to the rivals\' borders. The fish flee: fishing huts catch half.', god: 'poseidon', tier: 3, stage: 3, cost: { planks: 150, oil: 80, bronze: 30 }, cursed: true },
  { id: 'goats', name: 'Drunken Goats', desc: 'The flocks graze on the vines and come home merry: sheepfolds also make a little wine.', god: 'dionysus', tier: 0, stage: 1, cost: { grapes: 60, bread: 40 } },
  { id: 'theatre', name: 'Theatre of Masks', desc: 'Every 90 s the god puts on a mask and inspires one working building: it makes three times as much for 30 s.', god: 'dionysus', tier: 1, stage: 2, cost: { wine: 40, bread: 80 } },
  { id: 'maenads', name: "Maenads' Welcome", desc: 'Raiders who land are met with dancing and jars of wine: 1 raider for every 15 wine in store dances off (at most half of each band). The wine is drunk.', god: 'dionysus', tier: 2, stage: 2, cost: { wine: 80, grapes: 100 } },
  { id: 'revel', name: 'Endless Revel', desc: 'The feast never ends: all buildings produce 25% more, but 1 citizen in 10 is always too merry to work.', god: 'dionysus', tier: 3, stage: 4, cost: { wine: 200, bread: 200, cloth: 40 }, cursed: true },
  { id: 'obol', name: 'Lucky Obol', desc: 'Now and then a coin turns up under a stone: 1 click in 100 gathers 100 times as much.', god: 'hermes', tier: 0, stage: 1, cost: { gold: 80 } },
  { id: 'labyrinth', name: 'Labyrinth', desc: 'The god of travellers loves a road that comes back on itself: buildings next to a closed loop of road produce 15% more.', god: 'hermes', tier: 1, stage: 1, cost: { gold: 150, oil: 10 } },
  { id: 'thief', name: "Thief's Blessing", desc: 'The patron of thieves robs the robbers: each raider your hoplites slay drops 25 drachmae.', god: 'hermes', tier: 2, stage: 2, cost: { gold: 300, cloth: 20 } },
  { id: 'sandals', name: 'Winged Sandals', desc: 'Carriers fly: long hauls lose nothing at all. Hermes takes his toll on the ground: each road tile costs 5 marble.', god: 'hermes', tier: 3, stage: 3, cost: { gold: 1000, oil: 60, cloth: 60 }, cursed: true },
  { id: 'triangle', name: "Pythagoras' Triangle", desc: 'Three buildings of a kind set in a right angle (one beside, one above or below the corner) each produce 20% more.', god: 'athena', tier: 0, stage: 1, cost: { olives: 60, gold: 60 } },
  { id: 'mirror', name: "Narcissus' Mirror", desc: 'A building with a twin of its kind on the mirror tile across the Agora produces 15% more.', god: 'athena', tier: 1, stage: 2, cost: { olives: 120, oil: 30 } },
  { id: 'owl', name: 'Owl Counsel', desc: 'Owls nest in the olive trees and hoot advice: schools and the Academy make 10% more wisdom for each olive grove within 2 tiles (up to 60%).', god: 'athena', tier: 2, stage: 4, cost: { oil: 80, scrolls: 30 } },
  { id: 'aegis', name: 'Aegis', desc: 'The first attack in each stage turns back at the sight of the goddess\'s shield. She asks for proof of worth: advancing a stage costs 20% more.', god: 'athena', tier: 3, stage: 4, cost: { scrolls: 60, wisdom: 40, bronze: 30 }, cursed: true },
  { id: 'salvage', name: "Smith's Salvage", desc: 'Nothing is wasted at the divine forge: demolishing is free and gives back the whole cost.', god: 'hephaestus', tier: 0, stage: 1, cost: { wood: 100, stone: 60 } },
  { id: 'forge', name: 'Limping Forge', desc: 'Foundries cast twice as much bronze, but every few minutes one catches fire and stops for 30 s.', god: 'hephaestus', tier: 1, stage: 3, cost: { ore: 120, terracotta: 40 } },
  { id: 'automatons', name: 'Bronze Automatons', desc: 'Golden servants of the forge: the first building of each kind works with a full crew and no citizens.', god: 'hephaestus', tier: 2, stage: 3, cost: { bronze: 60, terracotta: 60 } },
  { id: 'talos', name: 'Talos', desc: 'A bronze giant wades around your island and crushes 3 raiders of every band as they land. He eats bronze: without it he sleeps.', god: 'hephaestus', tier: 3, stage: 4, cost: { bronze: 150, ore: 200, gold: 800 }, cursed: true },
  { id: 'pandora', name: "Pandora's Jar", desc: 'Open it once a god has given you all four boons: all buildings produce 10% more, but every few minutes a misfortune flies out of the jar.', god: 'pandora', tier: 3, stage: 2, cost: { gold: 500, wine: 50, terracotta: 20 }, cursed: true },
];

/** Tuning of the boons. */
export const BOON = {
  /** Every boon granted makes the gods ask this much more for the next. */
  costGrowth: 1.08,
  dolphins: { every: 30, fish: 12 },
  krakenShare: 0.2,
  /** Extra land radius, in tiles, and fishing huts' output under the risen seabed. */
  seabed: { radius: 2.5, fishMult: 0.5 },
  /** Wine per second from each sheepfold at full crew. */
  goatsWine: 0.04,
  theatre: { every: 90, lasts: 30, mult: 3 },
  maenads: { winePerRaider: 15, maxShare: 0.5 },
  revel: { prodMult: 1.25, idleShare: 0.1 },
  obol: { chance: 0.01, mult: 100 },
  labyrinthMult: 1.15,
  thiefGold: 25,
  sandalsRoadCost: { stone: 5 } as Cost,
  triangleMult: 1.2,
  mirrorMult: 1.15,
  owl: { radius: 2, per: 0.1, max: 0.6 },
  aegisStageCost: 1.2,
  /** Seconds between foundry fires, picked at random in this range, and how long one stops a foundry. */
  forge: { mult: 2, every: [120, 240], stall: 30 },
  talos: { crush: 3, bronze: 0.05 },
  pandora: { prodMult: 1.1, every: [180, 300] },
};

/** What can fly out of Pandora's jar. */
/** Each takes away a share of some goods (`lose`) and of the citizens (`pop`). */
export const MISFORTUNES: { text: string; lose: Cost; pop?: number }[] = [
  { text: 'Locusts fly out of the jar and strip the fields', lose: { grain: 0.3, figs: 0.3, olives: 0.3, grapes: 0.3 } },
  { text: 'A plague flies out of the jar', lose: {}, pop: 0.1 },
  { text: 'A swindler flies out of the jar and empties the treasury', lose: { gold: 0.1 } },
  { text: 'Woodworm flies out of the jar', lose: { wood: 0.25, planks: 0.15 } },
];
