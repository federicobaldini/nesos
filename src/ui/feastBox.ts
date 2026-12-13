// The feast box in the theatre's panel: what a feast gives and costs, the button to hold one, and how long it goes on or the town rests.
import { FEAST } from '../game/defs';
import type { Game } from '../game/game';
import { clock, costHtml } from './dom';
import { bareIcon, icon } from './icons';

export function feastHtml(game: Game) {
  const { feasts } = game;
  const title = '<div class="market-title">Feast</div>';
  if (feasts.on) return `${title}<p>${icon('heart')} The whole town is dancing: <b>${clock(feasts.left)}</b> to go.</p>`;
  if (feasts.rest > 0) return `${title}<p>${icon('sleep')} The town rests after the last feast. Ready for another in <b>${clock(feasts.rest)}</b>.</p>`;
  const { cost } = feasts;
  const ready = feasts.venue && game.canAfford(cost);
  const gives = `For ${feasts.lasts / 60} minutes everyone is happy and all buildings produce ${Math.round((FEAST.prodMult - 1) * 100)}% more.`;
  return `${title}<p>${gives}</p><button class="btn${ready ? ' primary' : ''}" data-action="feast"${ready ? '' : ' disabled'}>${bareIcon('theater')} Hold a feast<br>${costHtml(game, cost)}</button>`;
}
