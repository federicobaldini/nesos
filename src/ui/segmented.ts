// A row of buttons of which one is picked, with a hint below it.
import { $ } from './dom';

interface Segmented<Id extends string> {
  options: { id: Id; name: string }[];
  current(): Id;
  hint(): string;
  pick(id: Id): void;
}

/** A row of buttons picking one option, with a hint below (`#id` and `#id-hint`); returns a function that shows the current one. */
export function setupSegmented<Id extends string>(id: string, { options, current, hint, pick }: Segmented<Id>) {
  const group = $(id);
  const hintEl = $(`${id}-hint`);
  group.innerHTML = options.map((o) => `<button type="button" role="radio" data-level="${o.id}">${o.name}</button>`).join('');
  const show = () => {
    group.querySelectorAll<HTMLElement>('[data-level]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.level === current())));
    hintEl.textContent = hint();
  };
  group.addEventListener('click', (e) => {
    const level = (e.target as HTMLElement).closest<HTMLElement>('[data-level]')?.dataset.level;
    const option = options.find((o) => o.id === level);
    if (!option || option.id === current()) return;
    pick(option.id);
    show();
  });
  return show;
}
