// Game speed: how many times faster than normal the island lives, and the top bar button that changes it.
import { GAME_SPEEDS } from '../game/defs';
import { $ } from './dom';

export interface Speed {
  /** Seconds the simulation advances for each second of play. */
  readonly value: number;
  /** The next speed, or back to the first after the last. */
  next(): void;
  /** Back to normal speed. */
  reset(): void;
}

export function setupSpeed(): Speed {
  const button = $('btn-speed');
  let i = 0;
  const set = (to: number) => {
    i = to;
    button.textContent = `${GAME_SPEEDS[i]}×`;
    button.classList.toggle('on', i > 0);
  };
  const speed = {
    get value() {
      return GAME_SPEEDS[i];
    },
    next: () => set((i + 1) % GAME_SPEEDS.length),
    reset: () => set(0),
  };
  button.addEventListener('click', speed.next);
  speed.reset();
  return speed;
}
