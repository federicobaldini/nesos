// Victory screen: how the island was won, a picture of it, the time and the numbers, and the choice to go on or start again.
import { BOONS, FEATS, STAGES } from '../game/defs';
import type { Game } from '../game/game';
import { islandCode, kindDef } from '../game/islandCode';
import type { VictoryRecord } from '../game/victory';
import { $, setHtml } from './dom';
import { icon, type IconId } from './icons';

const WORDS: Record<VictoryRecord['kind'], { title: string; text: string }> = {
  wonder: { title: 'The Great Temple is finished', text: 'The doors open on the goddess, and ships far out at sea steer by the gold on her spear. Your island will be remembered.' },
  conquest: { title: 'The sea is yours', text: 'The last rival has laid down its arms. One people, one sea, and your Agora at the heart of it.' },
};

export interface VictoryHandlers {
  /** Paints the whole island. */
  picture(): HTMLCanvasElement;
  onNewIsland(): void;
}

export function setupVictory(game: Game, h: VictoryHandlers) {
  const modal = $('victory');
  const body = modal.querySelector<HTMLElement>('.victory-body')!;
  const close = () => modal.classList.add('hidden');
  const isOpen = () => !modal.classList.contains('hidden');
  modal.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    if (a === 'new') h.onNewIsland();
    else if (a === 'close') close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen()) return;
    e.preventDefault();
    close();
  });
  return {
    isOpen,
    show(record: VictoryRecord) {
      setHtml(body, html(game, record));
      body.querySelector('.victory-picture')!.appendChild(h.picture());
      modal.classList.remove('hidden');
    },
  };
}

/** Hours and minutes of play. */
function playTime(seconds: number) {
  const min = Math.round(seconds / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}

function html(game: Game, { kind, time, pop }: VictoryRecord) {
  const { title, text } = WORDS[kind];
  const stats: [IconId, string, string][] = [
    ['daytime', time === null ? '' : playTime(time), 'on the island'],
    ['people', String(pop), 'citizens'],
    ['heart', `${Math.round(game.happiness.value * 100)}%`, 'happiness'],
    ['house', String(game.buildings.length), 'buildings'],
    ['scroll', String(game.techs.size), 'discoveries'],
    ['sanctuary', `${game.boons.granted.size} / ${BOONS.length}`, 'boons'],
    ['star', `${game.feats.done.size} / ${FEATS.length}`, 'feats'],
  ];
  const cells = stats.filter(([, value]) => value).map(([ic, value, name]) => `<div>${icon(ic)}<b>${value}</b><small>${name}</small></div>`);
  return `<h2>${title}</h2><p class="victory-text">${text}</p><div class="victory-picture"></div>
    <p class="victory-stage">${STAGES[game.stage].name} on a ${kindDef(game.kind).name.toLowerCase()} island <small>${islandCode(game)}</small></p><div class="victory-stats">${cells.join('')}</div>`;
}
