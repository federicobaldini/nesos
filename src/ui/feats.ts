// Feats window: the optional goals of an island, which are done here, and which the player has ever done on any island.
import { FEATS, type FeatId } from '../game/defs';
import type { Game } from '../game/game';
import { $, setHtml } from './dom';
import { icon } from './icons';

const KEY = 'nesos-feats';

function everDone(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function setupFeats(game: Game) {
  const modal = $('feats');
  const list = modal.querySelector<HTMLElement>('.feat-list')!;
  const ever = everDone();
  const keep = (ids: Iterable<FeatId>) => {
    for (const id of ids) ever.add(id);
    localStorage.setItem(KEY, JSON.stringify([...ever]));
  };
  // an imported island brings its feats along
  if (game.feats.done.size) keep(game.feats.done);
  game.on((e) => e.type === 'feat' && keep([e.feat]));

  const isOpen = () => !modal.classList.contains('hidden');
  const update = () => {
    if (isOpen()) setHtml(list, FEATS.map((f) => featHtml(game, f, ever.has(f.id))).join(''));
  };
  const open = () => {
    modal.classList.remove('hidden');
    update();
  };
  const close = () => modal.classList.add('hidden');
  $('btn-feats').addEventListener('click', open);
  modal.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target === modal || target.closest('[data-action="close"]')) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen()) return;
    e.preventDefault();
    close();
  });
  return { open, close, update, isOpen };
}

function featHtml(game: Game, { id, name, desc, need }: (typeof FEATS)[number], ever: boolean) {
  const here = game.feats.done.has(id);
  const note = here ? 'Done' : need > 1 ? `${Math.min(need, game.feats.count(id))} / ${need}` : ever ? 'Done on another island' : '';
  return `<div class="feat ${here ? 'here' : ever ? 'ever' : ''}">${icon(here || ever ? 'star' : 'lock')}<div><b>${name}</b><p>${desc}</p></div><span>${note}</span></div>`;
}
