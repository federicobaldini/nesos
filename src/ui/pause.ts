// Pause overlay: holds whether the game is paused and shows the Paused card.
import { $ } from './dom';

export interface Pause {
  readonly paused: boolean;
  toggle(): void;
}

export function setupPause(onSettings: () => void): Pause {
  const modal = $('pause');
  const state = {
    get paused() {
      return !modal.classList.contains('hidden');
    },
    toggle() {
      modal.classList.toggle('hidden');
    },
  };
  modal.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const a = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (a === 'settings') onSettings();
    else if (target === modal || a === 'resume') state.toggle();
  });
  return state;
}
