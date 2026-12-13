// Tutorial steps for a new island: what to do next, and how to tell from the game state that it is done.
import type { BuildingId, NodeType, Tool } from '../game/defs';
import type { Game } from '../game/game';
import { tileCoords } from '../game/types';
import type { IconId } from './icons';

export interface TutorialStep {
  icon: IconId;
  title: string;
  text: string;
  /** What to click: a tree or rock on the map, a tool in the build menu, or the first of these elements in sight. */
  point: { node: NodeType } | { tool: Tool } | { elements: string[] };
  done(game: Game): boolean;
}

/** Wood that covers a Cottage and a Woodcutter, so the first builds are not blocked. */
const FIRST_WOOD = 22;

const hasLinked = (game: Game, ...types: BuildingId[]) => game.buildings.some((b) => types.includes(b.type) && game.isLinked(b));

const hasLinkedRoad = (game: Game) => [...game.roads].some((i) => game.isConnectedRoad(...tileCoords(i)));

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    icon: 'wood',
    point: { node: 'tree' },
    title: 'Gather by hand',
    text: `Click the pines and marble rocks near the Agora. Gather ${FIRST_WOOD} wood to start building.`,
    done: (g) => g.res.wood >= FIRST_WOOD || g.buildings.length > 1,
  },
  {
    icon: 'road',
    point: { tool: 'road' },
    title: 'Lay a road',
    text: 'Pick the road tool (R) and drag from the Agora. Every building must touch a road linked to the Agora, or it will not work.',
    done: hasLinkedRoad,
  },
  {
    icon: 'woodcutter',
    point: { tool: 'woodcutter' },
    title: 'Build a Woodcutter',
    text: 'Place it next to pines and touching the road. Each pine around it (up to 3) makes it faster. A free citizen walks in to work; click the building, then click it again to chop by hand too.',
    done: (g) => hasLinked(g, 'woodcutter'),
  },
  {
    icon: 'fishery',
    point: { tool: 'fishery' },
    title: 'Feed your people',
    text: 'Build a Fishing Hut on the coast, or a Fig Orchard on grass. People need food to grow; hungry people work at half speed.',
    done: (g) => hasLinked(g, 'fishery', 'orchard'),
  },
  {
    icon: 'house',
    point: { tool: 'house' },
    title: 'Build a Cottage',
    text: 'Cottages give room for more people, and more people means more workers. Watch the population counter at the top.',
    done: (g) => hasLinked(g, 'house'),
  },
  {
    icon: 'quarry',
    point: { tool: 'quarry' },
    title: 'Cut marble',
    text: 'Build a Quarry next to marble rocks. Carriers bring goods along the roads to the Agora: the further away, the less arrives.',
    done: (g) => hasLinked(g, 'quarry'),
  },
  {
    icon: 'harbor',
    point: { tool: 'harbor' },
    title: 'Build a Harbor',
    text: 'Place it on the coast, facing the open sea. Harbors earn the drachmae you need for buildings, technologies and stages.',
    done: (g) => hasLinked(g, 'harbor'),
  },
  {
    icon: 'sell',
    point: { elements: ['#trade .order:not(.hidden) [data-mode="sell"]', '#btn-trade'] },
    title: 'Sell a good',
    text: 'Open Trade (top bar) and set a good you have plenty of to Sell. Your harbor ships it to the ports for drachmae.',
    done: (g) => Object.values(g.trade.orders).some((o) => o.mode === 'sell'),
  },
  {
    icon: 'scroll',
    point: { elements: ['#tech .tech-node.available:not(.poor)', '#btn-tech'] },
    title: 'Research a technology',
    text: 'Press T to open the technologies. Each discovery is a permanent bonus: try Bronze Tools for faster gathering.',
    done: (g) => g.techs.size > 0,
  },
  {
    icon: 'megaron',
    point: { elements: ['#stage-panel [data-action="stage"]', '#stage-panel .collapse'] },
    title: 'Grow into a Hamlet',
    text: 'The panel above shows what the next stage costs. Pay it to raise new land from the sea and unlock new buildings.',
    done: (g) => g.stage >= 1,
  },
];

/** Shown once every step is done: what the tutorial left out. */
export const TUTORIAL_OUTRO =
  'Keep growing: Village, Market Town, Town, City, Polis. Build a Sanctuary for the boons of the gods, click the population to see who works where, ' +
  'and from the Village on, keep Barracks ready: rival islands send raiders by sea. The shield button opens the War panel.';
