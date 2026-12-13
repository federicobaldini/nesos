// Small DOM and formatting helpers shared by the HUD components.
import type { Cost } from '../game/defs';
import type { Game } from '../game/game';
import { costEntries } from '../game/types';
import { icon } from './icons';

export const $ = (id: string) => document.getElementById(id)!;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

const written = new WeakMap<Element, string>();

/**
 * Sets an element's markup or text only when it changed: the HUD refreshes ten times a second,
 * and rewriting identical content would still make the browser restyle and repaint it.
 */
export function setHtml(e: Element, html: string) {
  if (written.get(e) === html) return;
  written.set(e, html);
  e.innerHTML = html;
}
export function setText(e: Element, text: string) {
  if (written.get(e) === text) return;
  written.set(e, text);
  e.textContent = text;
}

/** Compact amount: 950, 1.2k, 34k, 1.5M. */
export function fmt(n: number): string {
  if (n < 1000) return Math.floor(n + 1e-6).toString();
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'k';
  return (n / 1e6).toFixed(1) + 'M';
}

/** Minutes and seconds, as 4:05. */
export function clock(seconds: number) {
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Signed rate per second, empty when it is about zero. */
export function fmtRate(r: number): string {
  if (Math.abs(r) < 0.05) return '';
  const v = Math.abs(r) < 10 ? Math.abs(r).toFixed(1) : Math.round(Math.abs(r)).toString();
  return `${r > 0 ? '+' : '−'}${v}/s`;
}

/** Cost chips, marking the resources the player is short of. */
export function costHtml(game: Game, cost: Cost) {
  return costEntries(cost)
    .map(([r, v]) => `<span class="cost ${game.res[r] < v ? 'short' : ''}">${icon(r)}${fmt(v)}</span>`)
    .join('');
}

/** Inputs or outputs of a building, e.g. "olives 1 + wood 0.5". */
export function ioHtml(c: Cost) {
  return costEntries(c)
    .map(([r, v]) => `${icon(r)} ${v}`)
    .join(' + ');
}

/** A label/value row as used in tooltips and info panels. */
export const tipRow = (label: string, value: string) => `<div class="tip-row"><span>${label}</span><span>${value}</span></div>`;

/**
 * Share of its CSS size the interface is drawn at (--ui-scale): positions read from the page are in screen pixels,
 * those written to an element's style in interface pixels, so they are divided by this.
 */
export const uiScale = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;

/** Keep a value inside the window with an 8px margin, in screen pixels. */
export const fitX = (left: number, width: number) => Math.max(8, Math.min(window.innerWidth - width - 8, left));

/**
 * A drop-down panel opened by a button in the top bar: toggles on click, closes on
 * Escape or a click elsewhere, and stays anchored under its button.
 */
export class Dropdown {
  constructor(
    readonly button: HTMLElement,
    readonly panel: HTMLElement,
    /** Left edge of the panel, given the button's rectangle and the panel's width. */
    private left: (r: DOMRect, width: number) => number,
    onToggle: () => void,
  ) {
    document.body.appendChild(panel);
    button.addEventListener('click', () => {
      panel.classList.toggle('hidden');
      button.classList.toggle('open', this.isOpen);
      onToggle();
      this.place();
    });
    window.addEventListener('pointerdown', (e) => {
      const t = e.target as Node;
      if (!panel.contains(t) && !button.contains(t)) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.isOpen) return;
      e.preventDefault();
      this.close();
    });
    window.addEventListener('resize', () => this.isOpen && this.place());
  }

  get isOpen() {
    return !this.panel.classList.contains('hidden');
  }

  close() {
    this.panel.classList.add('hidden');
    this.button.classList.remove('open');
  }

  /** Re-anchor under the button (the top bar may still be moving). */
  place() {
    if (!this.isOpen) return;
    const k = uiScale();
    const r = this.button.getBoundingClientRect();
    this.panel.style.top = `${(r.bottom + 8) / k}px`;
    this.panel.style.left = `${this.left(r, this.panel.offsetWidth * k) / k}px`;
  }
}
