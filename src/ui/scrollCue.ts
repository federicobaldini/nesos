// Arrows over the edges of a strip that scrolls sideways, shown only while there is more to see on that side.
import { el } from './dom';
import { icon } from './icons';

/** Share of the visible width an arrow scrolls by: a little stays in view to keep one's bearings. */
const STEP = 0.7;

/** Wraps a scroller with its arrows; returns a function to call when its content changes width. */
export function addScrollCue(scroller: HTMLElement) {
  const wrap = el('div', 'cue-wrap');
  scroller.replaceWith(wrap);
  const arrow = (side: 'left' | 'right') => {
    const b = el('button', `cue ${side} hidden`, icon('caret'));
    b.setAttribute('aria-label', `Scroll ${side}`);
    b.addEventListener('click', () => scroller.scrollBy({ left: (side === 'left' ? -STEP : STEP) * scroller.clientWidth, behavior: 'smooth' }));
    return b;
  };
  const left = arrow('left');
  const right = arrow('right');
  wrap.append(scroller, left, right);
  const update = () => {
    const spare = scroller.scrollWidth - scroller.clientWidth;
    // a pixel of slack: scroll positions are fractional on scaled screens
    left.classList.toggle('hidden', scroller.scrollLeft <= 1);
    right.classList.toggle('hidden', scroller.scrollLeft >= spare - 1);
  };
  scroller.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(scroller);
  return update;
}
