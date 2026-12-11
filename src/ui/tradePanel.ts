// Trade window: the ports a route can be opened to, with what each buys and sells, and the standing order for every good.
import { audio } from '../audio/audio';
import { PARTNERS, PARTNER_IDS, RESOURCES, STAGES, type OrderMode, type PartnerId, type ResourceId } from '../game/defs';
import type { Game } from '../game/game';
import { TRADED } from '../game/trade';
import { $, costHtml, el, fmt, setHtml, setText } from './dom';
import { icon } from './icons';

const MODES: { id: OrderMode; name: string }[] = [
  { id: 'hold', name: 'Hold' },
  { id: 'sell', name: 'Sell' },
  { id: 'buy', name: 'Buy' },
];

interface OrderRow {
  root: HTMLElement;
  stock: HTMLElement;
  modes: Map<OrderMode, HTMLButtonElement>;
  limit: HTMLElement;
  deal: HTMLElement;
}

/** Drachmae per unit, to one decimal only when it matters. */
const price = (v: number) => (v < 10 ? String(+v.toFixed(1)) : fmt(v));

export class TradePanel {
  private modal = $('trade');
  private ports = this.modal.querySelector<HTMLElement>('.ports')!;
  private sub = this.modal.querySelector<HTMLElement>('.trade-sub')!;
  private rows = new Map<ResourceId, OrderRow>();

  constructor(
    private game: Game,
    private refresh: () => void,
  ) {
    const orders = this.modal.querySelector<HTMLElement>('.orders')!;
    for (const r of TRADED) orders.appendChild(this.buildRow(r));
    this.modal.addEventListener('click', (e) => this.onClick(e));
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.isOpen) return;
      e.preventDefault();
      this.show(false);
    });
  }

  get isOpen() {
    return !this.modal.classList.contains('hidden');
  }
  show(open: boolean) {
    this.modal.classList.toggle('hidden', !open);
    if (open) this.update();
  }

  private onClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLElement>('[data-action]');
    if (target === this.modal || btn?.dataset.action === 'close') return this.show(false);
    if (!btn) return;
    const { action, r, p } = btn.dataset;
    const trade = this.game.trade;
    if (action === 'route') audio.play(trade.openRoute(p as PartnerId) ? 'coin' : 'error');
    else if (action === 'mode') trade.setMode(r as ResourceId, btn.dataset.mode as OrderMode);
    else if (action === 'limit') trade.stepLimit(r as ResourceId, btn.dataset.dir === '+' ? 1 : -1);
    else return;
    this.refresh();
  }

  private buildRow(r: ResourceId) {
    const root = el('div', 'order');
    root.append(el('span', 'o-ic', icon(r)), el('span', 'o-name', RESOURCES[r].name));
    const stock = el('span', 'o-stock');
    const seg = el('div', 'segmented');
    const modes = new Map<OrderMode, HTMLButtonElement>();
    for (const m of MODES) {
      const b = el('button', '', m.name);
      Object.assign(b.dataset, { action: 'mode', mode: m.id, r });
      seg.appendChild(b);
      modes.set(m.id, b);
    }
    const limit = el('span', 'o-limit');
    const stepper = el('div', 'o-step', `<button data-action="limit" data-dir="-" data-r="${r}">−</button>`);
    stepper.appendChild(limit);
    stepper.insertAdjacentHTML('beforeend', `<button data-action="limit" data-dir="+" data-r="${r}">+</button>`);
    const deal = el('span', 'o-deal');
    root.append(stock, seg, stepper, deal);
    const row = { root, stock, modes, limit, deal };
    this.rows.set(r, row);
    return root;
  }

  update() {
    if (!this.isOpen) return;
    const g = this.game;
    setText(this.sub, `Your harbors ship ${String(+g.trade.capacity.toFixed(1))} goods a second, the most valuable deals first. Each good goes to the open port that pays most, or comes from the one that asks least.`);
    setHtml(this.ports, PARTNER_IDS.map((p) => this.portCard(p)).join(''));
    for (const [r, row] of this.rows) this.updateRow(r, row);
  }

  private portCard(p: PartnerId) {
    const def = PARTNERS[p];
    const t = this.game.trade;
    const goods = (list: ResourceId[], at: (r: ResourceId) => number | undefined) =>
      list.map((r) => `<span class="good" title="${RESOURCES[r].name}">${icon(r)}${price(at(r)!)}</span>`).join('');
    const bought = TRADED.filter((r) => def.buys[r] !== undefined);
    const buys = def.buys['*'] ? 'Any good at its value' : goods(bought, (r) => t.salePrice(p, r));
    const sold = goods(Object.keys(def.sells) as ResourceId[], (r) => t.purchasePrice(p, r));
    const foot = t.open.has(p)
      ? `<span class="open">${icon('check')} Route open</span>`
      : this.game.stage < def.stage
        ? `<span class="locked">${icon('lock')} ${STAGES[def.stage].name}</span>`
        : `<button class="btn" data-action="route" data-p="${p}">Open route ${costHtml(this.game, t.routeCost(p))}</button>`;
    return `<div class="port${t.open.has(p) ? ' is-open' : ''}"><b>${def.name}</b><p>${def.desc}</p>
      <div class="port-goods"><span>Buys</span><div>${buys}</div></div>
      <div class="port-goods"><span>Sells</span><div>${sold || '—'}</div></div>${foot}</div>`;
  }

  private updateRow(r: ResourceId, row: OrderRow) {
    const g = this.game;
    const unlock = RESOURCES[r].stage;
    const shown = unlock === undefined || g.stage >= unlock || g.res[r] >= 1;
    row.root.classList.toggle('hidden', !shown);
    if (!shown) return;
    const order = g.trade.orders[r];
    const sale = g.trade.bestSale(r);
    const purchase = g.trade.bestPurchase(r);
    setText(row.stock, fmt(g.res[r]));
    for (const [m, b] of row.modes) {
      b.setAttribute('aria-checked', String(m === order.mode));
      b.disabled = m === 'buy' && !purchase && order.mode !== 'buy';
    }
    row.root.dataset.mode = order.mode;
    setText(row.limit, order.mode === 'buy' ? `up to ${fmt(order.limit)}` : `keep ${fmt(order.limit)}`);
    setHtml(row.deal, this.dealText(order.mode, order.mode === 'buy' ? purchase : sale));
  }

  private dealText(mode: OrderMode, deal: { partner: PartnerId; price: number } | null) {
    if (mode === 'hold') return '';
    if (!deal) return `<span class="none">${mode === 'buy' ? 'No open port sells it' : 'No open port buys it'}</span>`;
    return `${mode === 'buy' ? 'from' : 'to'} ${PARTNERS[deal.partner].name} · ${price(deal.price)} ${icon('gold')}`;
  }
}

