// What the stage panel asks for next: the price of the next stage or, once the island is a Polis, the Great Temple phase by phase.
import { STAGES, WONDER, type Cost } from '../game/defs';
import type { Game } from '../game/game';
import { icon } from './icons';

export interface Goal {
  title: string;
  note: string;
  /** Goods to gather, and the button that spends them. */
  price?: { cost: Cost; action: 'stage' | 'wonder'; label: string };
  /** Work under way: a progress bar instead of a price. */
  working?: boolean;
}

export function stageGoal(game: Game): Goal {
  const next = STAGES[game.stage + 1];
  const cost = game.stageCost();
  if (next && cost) return { title: `Grow into a <b>${next.name}</b>`, note: `${icon('star')} Unlocks: ${next.unlocks}`, price: { cost, action: 'stage', label: 'Expand the island' } };
  return wonderGoal(game);
}

function wonderGoal({ wonder }: Game): Goal {
  const { building, phase, cost } = wonder;
  if (!building) return { title: 'Raise the <b>Great Temple</b>', note: `${icon('greatTemple')} The last work of your people. Mark out its site from the City tab, on 3 × 3 clear tiles by a road.` };
  if (!phase) return { title: 'The <b>Great Temple</b> stands', note: `${icon('star')} Your island will be remembered. Keep building as long as you like.` };
  const title = `Great Temple, ${building.wonder.phase + 1} of ${WONDER.phases.length}: <b>${phase.name}</b>`;
  if (cost) return { title, note: phase.desc, price: { cost, action: 'wonder', label: 'Start the work' } };
  return { title, note: phase.desc, working: true };
}

/** Changes whenever the goal does, so the panel is drawn again only then. */
export const goalKey = (game: Game) => `${game.stage}:${JSON.stringify(game.stageCost() ?? [!!game.wonder.building, game.wonder.phase?.name, game.wonder.cost])}`;
