// Hover card for a good in the top bar: its stock and flow, the buildings that make and use it, its value and trade order.
import { BUILDINGS, EDIBLES, FOOD_PER_POP, RESOURCES, type BuildingId, type ResourceId } from '../game/defs';
import type { Game } from '../game/game';
import { outputsOf } from '../game/town';
import { tradable } from '../game/trade';
import { el, fitX, fmt, fmtRate, setHtml, tipRow, uiScale } from './dom';
import { icon } from './icons';

/** The food chip shows every edible good together. */
export type TipSubject = ResourceId | 'food';

/** Gap between a chip and its card, in screen pixels. */
const GAP = 8;
const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];

export class ResourceTip {
  private root = el('div', 'panel res-tip hidden');
  private subject: TipSubject | null = null;
  private anchor: HTMLElement | null = null;

  constructor(private game: Game) {
    document.body.appendChild(this.root);
  }

  attach(chip: HTMLElement, subject: TipSubject) {
    chip.addEventListener('mouseenter', () => {
      [this.subject, this.anchor] = [subject, chip];
      this.update();
    });
    chip.addEventListener('mouseleave', () => {
      this.subject = null;
      this.root.classList.add('hidden');
    });
  }

  update() {
    if (!this.subject || !this.anchor) return;
    setHtml(this.root, this.subject === 'food' ? this.foodHtml() : this.goodHtml(this.subject));
    this.root.classList.remove('hidden');
    const k = uiScale();
    const r = this.anchor.getBoundingClientRect();
    const w = this.root.offsetWidth * k;
    this.root.style.left = `${fitX(r.left + r.width / 2 - w / 2, w) / k}px`;
    this.root.style.top = `${(r.bottom + GAP) / k}px`;
  }

  private goodHtml(r: ResourceId) {
    const g = this.game;
    const def = RESOURCES[r];
    const rows = [tipRow('In store', fmt(g.res[r])), tipRow('Change', fmtRate(g.rates[r]) || 'steady')];
    const makers = this.buildings((id) => !!outputsOf(g, id)[r]);
    const users = this.buildings((id) => !!BUILDINGS[id].consumes?.[r]);
    rows.push(tipRow('Made by', makers || (def.intangible ? 'nobody yet' : 'gathering by hand, trade')));
    if (users || def.edible) rows.push(tipRow('Used by', [users, def.edible ? 'citizens eat it' : ''].filter(Boolean).join(', ')));
    if (def.price) rows.push(tipRow('Value', `${icon('gold')} ${+g.bonuses.price(r).toFixed(1)} each`));
    if (tradable(r)) {
      const o = g.trade.orders[r];
      rows.push(tipRow('Harbors', o.mode === 'hold' ? 'hold it' : `${o.mode} ${o.mode === 'sell' ? 'above' : 'up to'} ${fmt(o.limit)}`));
    }
    return `<div class="tip-head"><span class="big">${icon(r)}</span><b>${def.name}</b></div>${rows.join('')}`;
  }

  private foodHtml() {
    const g = this.game;
    const eaten = g.pop * FOOD_PER_POP * g.bonuses.foodUseMult;
    const rows = EDIBLES.map((r) => tipRow(`${icon(r)} ${RESOURCES[r].name}`, fmt(g.res[r])));
    rows.push(tipRow('Eaten', `${eaten.toFixed(1)}/s`), tipRow('Fed', `${Math.round(g.fed * 100)}%`));
    return `<div class="tip-head"><span class="big">${icon('bread')}</span><b>Food</b></div><p>Citizens eat a little of every food in store.</p>${rows.join('')}`;
  }

  /** Building types matching a test, each with how many the player has, as text. */
  private buildings(test: (id: BuildingId) => boolean) {
    return BUILDING_IDS.filter(test)
      .map((id) => `${BUILDINGS[id].name}${this.game.count(id) ? ` ×${this.game.count(id)}` : ''}`)
      .join(', ');
  }
}
