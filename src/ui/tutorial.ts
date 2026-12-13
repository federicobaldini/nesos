// Tutorial card under the stage panel: one step at a time, ticked off by the game state; progress kept in localStorage.
import type { Game } from '../game/game';
import { $, setHtml } from './dom';
import { icon } from './icons';
import { TutorialPointer, type PointerTargets } from './tutorialPointer';
import { TUTORIAL_OUTRO, TUTORIAL_STEPS } from './tutorialSteps';

const STORAGE_KEY = 'nesos-tutorial';
const DONE = 'done';

export class Tutorial {
  private root = $('tutorial');
  /** Index of the current step; TUTORIAL_STEPS.length once all are done. */
  private step: number;
  private finished: boolean;
  /** Whether the player has seen a step this session: an island that already did everything skips the tutorial silently. */
  private shown = false;

  private pointer: TutorialPointer;

  constructor(
    private game: Game,
    targets: PointerTargets,
  ) {
    this.pointer = new TutorialPointer(game, targets);
    const saved = localStorage.getItem(STORAGE_KEY);
    this.finished = saved === DONE;
    this.step = Math.min(TUTORIAL_STEPS.length, Number(saved) || 0);
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-action="close"]')) this.finish();
    });
  }

  /** Forget the progress: the next island starts the tutorial from the first step. */
  static reset() {
    localStorage.removeItem(STORAGE_KEY);
  }

  restart() {
    this.step = 0;
    this.finished = false;
    this.shown = true;
    localStorage.setItem(STORAGE_KEY, '0');
    this.update();
  }

  update() {
    if (this.finished) return;
    const from = this.step;
    while (this.step < TUTORIAL_STEPS.length && TUTORIAL_STEPS[this.step].done(this.game)) this.step++;
    if (this.step !== from) localStorage.setItem(STORAGE_KEY, String(this.step));
    if (this.step === TUTORIAL_STEPS.length && !this.shown) return this.finish();
    this.shown = true;
    this.root.classList.remove('hidden');
    this.pointer.show(TUTORIAL_STEPS[this.step]?.point ?? null);
    setHtml(this.root, this.step < TUTORIAL_STEPS.length ? this.stepHtml() : this.outroHtml());
  }

  private stepHtml() {
    const s = TUTORIAL_STEPS[this.step];
    return `<div class="tut-head"><span class="tut-count">Tutorial · ${this.step + 1}/${TUTORIAL_STEPS.length}</span>
      <button class="x" data-action="close" title="Skip the tutorial">${icon('close')}</button></div>
      <div class="tut-title"><span class="tut-ic">${icon(s.icon)}</span>${s.title}</div>
      <p class="tut-text">${s.text}</p>`;
  }

  private outroHtml() {
    return `<div class="tut-head"><span class="tut-count">Tutorial complete</span></div>
      <div class="tut-title"><span class="tut-ic">${icon('star')}</span>Well done!</div>
      <p class="tut-text">${TUTORIAL_OUTRO}</p>
      <button class="btn primary" data-action="close">Close</button>`;
  }

  private finish() {
    this.finished = true;
    this.pointer.show(null);
    localStorage.setItem(STORAGE_KEY, DONE);
    this.root.classList.add('hidden');
  }
}
