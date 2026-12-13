// Bar shown over the map in the happiness view: the average, what the colours mean, and the way out.
import type { Game } from '../game/game';
import { MAKER_COLORS, MOOD_BANDS } from '../render/moodView';
import { el, setHtml } from './dom';
import { icon } from './icons';

const BANDS = MOOD_BANDS.map((b) => `<span class="mood-key"><i style="background:${b.color}"></i>${b.name}</span>`).join('');
const MAKERS = [
  ['good', 'cheers'],
  ['bad', 'annoys'],
  ['idle', 'not at work'],
] as const;
const OUTLINES = MAKERS.map(([id, name]) => `<span class="mood-key"><i class="ring" style="border-color:${MAKER_COLORS[id]}"></i>${name}</span>`).join('');

export class MoodBar {
  private root = el('div', 'highlight-bar mood-bar panel hidden');
  private average = el('span', 'mood-average');

  constructor(
    private game: Game,
    private view: { readonly moodView: boolean; showMoods(on: boolean): void },
  ) {
    const close = el('button', 'hl-tag clear', `${icon('close')} Close <kbd>H</kbd>`);
    close.addEventListener('click', () => view.showMoods(false));
    this.root.append(this.average, el('span', 'mood-keys', BANDS), el('span', 'mood-keys', OUTLINES), close);
    document.body.appendChild(this.root);
  }

  update() {
    this.root.classList.toggle('hidden', !this.view.moodView);
    if (this.view.moodView) setHtml(this.average, `${icon('heart')} Happiness <b>${Math.round(this.game.happiness.value * 100)}%</b>`);
  }
}
