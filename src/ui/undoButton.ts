// Undo button: floats over the build menu for the few seconds in which the last building placed can be taken back.
import { BUILDINGS } from '../game/defs';
import type { Game } from '../game/game';
import { $, el, setText } from './dom';
import { icon } from './icons';

export class UndoButton {
  private root = el('button', 'undo hidden', `${icon('undo')}<span></span><b></b><kbd>Z</kbd>`);
  private label = this.root.querySelector('span')!;
  private seconds = this.root.querySelector('b')!;

  constructor(
    private game: Game,
    undo: () => void,
  ) {
    this.root.title = 'Take the building back and get everything it cost';
    this.root.addEventListener('click', undo);
    $('build').prepend(this.root);
  }

  update() {
    const last = this.game.undo.last;
    this.root.classList.toggle('hidden', !last);
    if (!last) return;
    setText(this.label, `Undo ${BUILDINGS[last.building.type].name}`);
    setText(this.seconds, `${Math.ceil(last.left)}s`);
  }
}
