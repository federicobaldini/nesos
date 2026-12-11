// DOM overlay: resource bar, categorized build menu with tooltips, stage panel, building info and toasts.
import { audio } from '../audio/audio';
import { icon, type IconId } from './icons';
import {
  DEMOLISH_COST,
  ROAD_COST,
  BUILDINGS,
  BUILD_ORDER,
  NODES,
  RESOURCE_GROUPS,
  RESOURCE_IDS,
  RESOURCES,
  STAGES,
  TECHS,
  TRANSPORT_TIERS,
  type BuildingId,
  type Cost,
  type ResourceId,
  type Tool,
} from '../game/defs';
import type { Game } from '../game/game';
import { costEntries, type Building, type ToastKind } from '../game/types';

export interface Controller {
  buildType: Tool | null;
  selected: Building | null;
  setBuild(id: Tool | null): void;
  select(b: Building | null): void;
  reset(): void;
  openTech(): void;
  /** Building types picked out on the map (shared with the renderer). */
  highlight: Set<BuildingId>;
}

const PIN_KEY = 'nesos-pinned';
/** Order of the always-visible resources in the top bar. */
const CORE_ORDER: ResourceId[] = ['gold', 'food', 'wisdom'];

export function fmt(n: number): string {
  if (n < 1000) return Math.floor(n + 1e-6).toString();
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'k';
  return (n / 1e6).toFixed(1) + 'M';
}

function fmtRate(r: number): string {
  if (Math.abs(r) < 0.05) return '';
  const v = Math.abs(r) < 10 ? Math.abs(r).toFixed(1) : Math.round(Math.abs(r)).toString();
  return `${r > 0 ? '+' : '−'}${v}/s`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

const $ = (id: string) => document.getElementById(id)!;

const STAGE_ICONS: IconId[] = ['tent', 'megaron', 'stoa', 'hall'];

/** Resources that only appear in the top bar once they become relevant. */

interface Category {
  name: string;
  icon: IconId;
  items: Tool[];
}
const CATEGORIES: Category[] = [
  { name: 'Roads', icon: 'road', items: ['road', 'demolish'] },
  { name: 'Homes', icon: 'house', items: ['house'] },
  { name: 'Food', icon: 'food', items: ['garden', 'fishery'] },
  { name: 'Resources', icon: 'woodcutter', items: ['woodcutter', 'quarry', 'olivegrove', 'mine', 'papermaker'] },
  { name: 'Workshops', icon: 'oil', items: ['oilpress', 'sawmill', 'kiln', 'foundry', 'scriptorium'] },
  { name: 'Learning', icon: 'wisdom', items: ['school', 'academy'] },
  { name: 'Trade', icon: 'harbor', items: ['harbor', 'storehouse', 'lighthouse'] },
];

const TOOL_INFO: Record<'road' | 'demolish', { name: string; key: string; desc: string }> = {
  road: {
    name: 'Road',
    key: 'R',
    desc: 'Every building must touch a road linked to the Agora to work. Click and drag to paint.',
  },
  demolish: {
    name: 'Demolish',
    key: 'X',
    desc: 'Hired workers tear down roads and buildings (50% of the materials back) and clear pines and rocks for free (+5 resources). Drag to clear.',
  },
};

const PLACEMENT_TEXT = { land: 'Anywhere on land', grass: 'On grass (not sand)', coast: 'On the coast' };

function costHtml(game: Game, cost: Cost) {
  return costEntries(cost)
    .map(([r, v]) => `<span class="cost ${game.res[r] < v ? 'short' : ''}">${icon(r)}${fmt(v)}</span>`)
    .join('');
}

function ioHtml(c: Cost) {
  return costEntries(c)
    .map(([r, v]) => `${icon(r)} ${v}`)
    .join(' + ');
}

export class Hud {
  private chips = new Map<ResourceId, { root: HTMLElement; amt: HTMLElement; rate: HTMLElement; sell?: HTMLButtonElement }>();
  private goodsBtn!: HTMLButtonElement;
  private goodsPanel!: HTMLElement;
  private goodsRows = new Map<ResourceId, { root: HTMLElement; amt: HTMLElement; rate: HTMLElement; sell?: HTMLElement; pin: HTMLElement }>();
  /** Goods the player pinned to the top bar (a UI preference, kept outside the save). */
  private pinned = new Set<ResourceId>(JSON.parse(localStorage.getItem(PIN_KEY) ?? '[]'));
  private cards = new Map<Tool, { root: HTMLButtonElement; costEl: HTMLElement; costKey: string }>();
  private tabs: HTMLButtonElement[] = [];
  private tab = 0;
  private hovered: Tool | null = null;
  private stageEl = $('stage-panel');
  private infoEl = $('info-panel');
  private tooltipEl = $('build-tooltip');
  private toastsEl = $('toasts');
  private citizensEl!: HTMLElement;
  /** Re-anchor open drop-downs to their buttons (the top bar may still be moving). */
  private placeOpen: (() => void)[] = [];
  private citizensKey = '';
  private highlightEl!: HTMLElement;
  private highlightKey = '';
  private stageRows: { r: ResourceId; need: number; val: HTMLElement; bar: HTMLElement; row: HTMLElement; hint: HTMLElement }[] = [];
  private stageBtn: HTMLButtonElement | null = null;
  private techBtn!: HTMLButtonElement;
  private renderedStage = -1;
  private renderedInfo: Building | null = null;
  private infoStatus: HTMLElement | null = null;
  private collapsed = false;

  constructor(
    private game: Game,
    private ctrl: Controller,
  ) {
    this.buildTopBar();
    this.buildMenu();
    this.buildCitizens();
    this.stageEl.addEventListener('click', (e) => this.onStageClick(e));
    this.infoEl.addEventListener('click', (e) => this.onInfoClick(e));
  }

  // ---------- construction ----------
  private buildTopBar() {
    const bar = $('resources');
    const order = [...CORE_ORDER, ...RESOURCE_IDS.filter((r) => !CORE_ORDER.includes(r))];
    for (const r of order) {
      const def = RESOURCES[r];
      const chip = el('div', 'chip res');
      chip.title = def.price ? `${def.name} · sells for ${def.price} drachmae each` : def.name;
      chip.appendChild(el('span', 'ic', icon(r)));
      const amt = el('span', 'amt', '0');
      const rate = el('span', 'rate');
      const nums = el('span', 'nums');
      nums.append(amt, rate);
      chip.appendChild(nums);
      let sell: HTMLButtonElement | undefined;
      if (def.price > 0) {
        sell = el('button', 'sell', icon('sell'));
        sell.title = `Sell ${def.name.toLowerCase()} at harbors for ${def.price} drachmae each`;
        sell.addEventListener('click', () => {
          this.game.sell[r] = !this.game.sell[r];
          this.update();
        });
        chip.appendChild(sell);
      }
      bar.appendChild(chip);
      this.chips.set(r, { root: chip, amt, rate, sell });
    }
    this.buildGoodsPanel(bar);
    const music = $('btn-music');
    const label = () => (music.innerHTML = icon(audio.musicVolume > 0 ? 'music' : 'musicOff'));
    label();
    music.addEventListener('click', () => {
      audio.setMusicVolume(audio.musicVolume > 0 ? 0 : 0.5);
      label();
    });
  }

  /** Population chip opens a panel of who works where, with per-type map highlighting. */
  private buildCitizens() {
    const pop = $('pop');
    const panel = el('div', 'panel citizens-panel hidden');
    this.citizensEl = panel;
    document.body.appendChild(panel);
    this.highlightEl = el('div', 'highlight-bar panel hidden');
    document.body.appendChild(this.highlightEl);
    const place = () => {
      const r = pop.getBoundingClientRect();
      panel.style.top = `${r.bottom + 8}px`;
      panel.style.left = `${Math.max(8, Math.min(window.innerWidth - panel.offsetWidth - 8, r.right - panel.offsetWidth))}px`;
    };
    this.placeOpen.push(() => !panel.classList.contains('hidden') && place());
    pop.addEventListener('click', () => {
      panel.classList.toggle('hidden');
      pop.classList.toggle('open', !panel.classList.contains('hidden'));
      this.citizensKey = '';
      this.update();
      place();
    });
    const close = () => {
      panel.classList.add('hidden');
      pop.classList.remove('open');
    };
    window.addEventListener('pointerdown', (e) => {
      const t = e.target as Node;
      if (!panel.contains(t) && !pop.contains(t)) close();
    });
    window.addEventListener('keydown', (e) => e.key === 'Escape' && close());
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-hl]');
      if (!btn) return;
      const id = btn.dataset.hl as BuildingId | 'clear';
      if (id === 'clear') this.ctrl.highlight.clear();
      else this.toggleHighlight(id);
    };
    panel.addEventListener('click', onClick);
    this.highlightEl.addEventListener('click', onClick);
  }

  private toggleHighlight(id: BuildingId) {
    if (this.ctrl.highlight.has(id)) this.ctrl.highlight.delete(id);
    else this.ctrl.highlight.add(id);
    audio.play('click');
    this.citizensKey = '';
    this.update();
  }

  private renderCitizens() {
    const g = this.game;
    const types = BUILD_ORDER.filter((id) => g.count(id) > 0);
    const rows = types.map((id) => {
      const def = BUILDINGS[id];
      const list = g.buildings.filter((b) => b.type === id);
      const staff = list.reduce((n, b) => n + b.assigned, 0);
      const trouble = list.filter((b) => b.status !== 'ok').length;
      return { id, def, n: list.length, staff, cap: def.workers * list.length, trouble };
    });
    const working = rows.reduce((n, r) => n + r.staff, 0);
    const hl = this.ctrl.highlight;
    const key = JSON.stringify([Math.floor(g.pop), g.popCap(), g.workersFree, rows, [...hl]]);
    if (key === this.citizensKey) return;
    this.citizensKey = key;
    const row = (r: (typeof rows)[number]) => `<div class="cit-row ${hl.has(r.id) ? 'on' : ''}">
        <span class="g-ic">${icon(r.id)}</span>
        <span class="cit-name">${r.def.name}${r.n > 1 ? ` <small>× ${r.n}</small>` : ''}</span>
        <span class="cit-staff">${r.cap ? `${icon('worker')} ${r.staff}/${r.cap}` : r.def.popCap ? `${icon('people')} ${(r.def.popCap + g.housingBonus) * r.n}` : ''}</span>
        <span class="cit-warn">${r.trouble ? `<span title="${r.trouble} not working">${icon('warning')}${r.trouble}</span>` : ''}</span>
        <button class="g-pin cit-eye ${hl.has(r.id) ? 'on' : ''}" data-hl="${r.id}" title="Highlight on the map">${icon('eye')}</button>
      </div>`;
    const jobs = rows.filter((r) => r.cap > 0);
    const other = rows.filter((r) => r.cap === 0);
    this.citizensEl.innerHTML = `<div class="cit-sum">
        <div><b>${Math.floor(g.pop)}</b><small>citizens</small></div>
        <div><b>${working}</b><small>working</small></div>
        <div class="${g.workersFree ? 'idle' : ''}"><b>${g.workersFree}</b><small>idle</small></div>
        <div><b>${g.popCap()}</b><small>homes for</small></div>
      </div>
      ${g.fed < 0.99 && g.pop > 0 ? `<div class="cit-hungry">${icon('warning')} Not enough food: people work at half speed and stop arriving.</div>` : ''}
      ${g.workersFree === 0 && rows.some((r) => r.staff < r.cap) ? `<div class="cit-hint">Every citizen has a job. Build cottages for more workers, or pause a building to free its crew.</div>` : ''}
      <div class="goods-group">Jobs</div>${jobs.map(row).join('')}
      ${other.length ? `<div class="goods-group">Other buildings</div>${other.map(row).join('')}` : ''}
      ${hl.size ? `<button class="btn cit-clear" data-hl="clear">Clear highlights</button>` : ''}`;
  }

  private renderHighlightBar() {
    const hl = [...this.ctrl.highlight];
    const key = hl.join();
    if (key === this.highlightKey) return;
    this.highlightKey = key;
    this.highlightEl.classList.toggle('hidden', !hl.length);
    this.highlightEl.innerHTML = `<span>Highlighted</span>${hl
      .map((id) => `<button class="hl-tag" data-hl="${id}" title="Stop highlighting">${icon(id)}${BUILDINGS[id].name}${icon('close', 'x')}</button>`)
      .join('')}<button class="hl-tag clear" data-hl="clear">${icon('close')} Clear</button>`;
  }

  /** The Goods button and its drop-down: every non-core resource, grouped, with sell and pin toggles. */
  private buildGoodsPanel(bar: HTMLElement) {
    this.goodsBtn = el('button', 'chip goods-btn', `<span class="ic">${icon('storehouse')}</span><b>Goods</b>${icon('caret', 'caret')}<span class="dot"></span>`);
    this.goodsBtn.title = 'All goods: amounts, selling and pinning to the bar';
    bar.appendChild(this.goodsBtn);
    const panel = el('div', 'panel goods-panel hidden');
    this.goodsPanel = panel;
    for (const g of RESOURCE_GROUPS) {
      panel.appendChild(el('div', 'goods-group', g.name));
      for (const r of RESOURCE_IDS.filter((id) => RESOURCES[id].group === g.id)) {
        const def = RESOURCES[r];
        const row = el('div', 'goods-row');
        row.dataset.group = g.id;
        const amt = el('span', 'g-amt');
        const rate = el('span', 'g-rate');
        row.append(el('span', 'g-ic', icon(r)), el('span', 'g-name', def.name), amt, rate);
        let sell: HTMLElement | undefined;
        if (def.price > 0) {
          sell = el('button', 'g-sell', `${icon('sell')}<span>Sell</span>`);
          sell.title = `Sell at harbors for ${def.price} drachmae each`;
          sell.addEventListener('click', () => {
            this.game.sell[r] = !this.game.sell[r];
            this.update();
          });
          row.appendChild(sell);
        } else row.appendChild(el('span'));
        const pin = el('button', 'g-pin', icon('pin'));
        pin.title = 'Pin to the top bar';
        pin.addEventListener('click', () => {
          if (this.pinned.has(r)) this.pinned.delete(r);
          else this.pinned.add(r);
          localStorage.setItem(PIN_KEY, JSON.stringify([...this.pinned]));
          this.update();
        });
        row.appendChild(pin);
        panel.appendChild(row);
        this.goodsRows.set(r, { root: row, amt, rate, sell, pin });
      }
    }
    document.body.appendChild(panel);
    const place = () => {
      const r = this.goodsBtn.getBoundingClientRect();
      panel.style.top = `${r.bottom + 8}px`;
      panel.style.left = `${Math.max(8, Math.min(window.innerWidth - panel.offsetWidth - 8, r.left + r.width / 2 - panel.offsetWidth / 2))}px`;
    };
    this.placeOpen.push(() => !panel.classList.contains('hidden') && place());
    this.goodsBtn.addEventListener('click', () => {
      panel.classList.toggle('hidden');
      this.goodsBtn.classList.toggle('open', !panel.classList.contains('hidden'));
      this.update();
      place();
    });
    const close = () => {
      panel.classList.add('hidden');
      this.goodsBtn.classList.remove('open');
    };
    window.addEventListener('pointerdown', (e) => {
      const t = e.target as Node;
      if (!panel.contains(t) && !this.goodsBtn.contains(t)) close();
    });
    window.addEventListener('keydown', (e) => e.key === 'Escape' && close());
    window.addEventListener('resize', () => !panel.classList.contains('hidden') && place());
  }

  private buildMenu() {
    const tabsEl = $('build-tabs');
    CATEGORIES.forEach((c, i) => {
      const t = el('button', 'tab', `${icon(c.icon)} ${c.name}`);
      t.addEventListener('click', () => this.showTab(i));
      tabsEl.appendChild(t);
      this.tabs.push(t);
    });
    const bar = $('buildbar');
    for (const c of CATEGORIES)
      for (const id of c.items) {
        const info = id === 'road' || id === 'demolish' ? TOOL_INFO[id] : null;
        const def = info ? null : BUILDINGS[id as BuildingId];
        const n = BUILD_ORDER.indexOf(id as BuildingId) + 1;
        const key = info ? info.key : n <= 9 ? String(n) : '';
        const root = el('button', 'card');
        root.innerHTML = `<span class="key">${key}</span><span class="big">${icon(id)}</span><span class="name">${info?.name ?? def!.name}</span>`;
        const costEl = el('span', 'costs');
        root.appendChild(costEl);
        root.addEventListener('click', () => {
          if (root.classList.contains('locked')) return;
          this.ctrl.setBuild(this.ctrl.buildType === id ? null : id);
        });
        root.addEventListener('mouseenter', () => {
          this.hovered = id;
          this.renderTooltip();
        });
        root.addEventListener('mouseleave', () => {
          this.hovered = null;
          this.tooltipEl.classList.add('hidden');
        });
        bar.appendChild(root);
        this.cards.set(id, { root, costEl, costKey: '' });
      }
    this.showTab(0);
  }

  showTab(i: number) {
    this.tab = i;
    this.tabs.forEach((t, j) => t.classList.toggle('on', j === i));
    for (const [id, c] of this.cards) c.root.classList.toggle('hidden', !CATEGORIES[i].items.includes(id));
  }

  /** Called when a tool is chosen by keyboard: jump to its tab. */
  revealTool(id: Tool) {
    const i = CATEGORIES.findIndex((c) => c.items.includes(id));
    if (i >= 0 && i !== this.tab) this.showTab(i);
  }

  private renderTooltip() {
    const id = this.hovered;
    if (!id) return;
    const g = this.game;
    const tip = this.tooltipEl;
    let html: string;
    if (id === 'road' || id === 'demolish') {
      const info = TOOL_INFO[id];
      html = `<div class="tip-head"><span class="big">${icon(id)}</span><b>${info.name}</b><kbd>${info.key}</kbd></div>
        <p>${info.desc}</p>${
          id === 'road'
            ? `<div class="tip-row"><span>Cost per tile</span><span>${costHtml(g, ROAD_COST)}</span></div>`
            : `<div class="tip-row"><span>Road</span><span>${costHtml(g, { gold: DEMOLISH_COST.road })}</span></div>
               <div class="tip-row"><span>Building</span><span>${costHtml(g, { gold: DEMOLISH_COST.building })}</span></div>`
        }`;
    } else {
      const def = BUILDINGS[id];
      const locked = g.stage < def.stage;
      const rows: string[] = [];
      rows.push(`<div class="tip-row"><span>Cost</span><span>${costHtml(g, g.costOf(id))}</span></div>`);
      if (def.workers) rows.push(`<div class="tip-row"><span>Workers</span><span>${icon('worker')} up to ${def.workers}</span></div>`);
      if (def.popCap) rows.push(`<div class="tip-row"><span>Houses</span><span>${icon('people')} +${def.popCap}</span></div>`);
      if (def.consumes) rows.push(`<div class="tip-row"><span>Uses</span><span>${ioHtml(def.consumes)} /s</span></div>`);
      if (def.produces) rows.push(`<div class="tip-row"><span>Makes</span><span>${ioHtml(def.produces)} /s</span></div>`);
      if (def.sells) rows.push(`<div class="tip-row"><span>Ships</span><span>${def.sells} goods/s</span></div>`);
      rows.push(`<div class="tip-row"><span>Place</span><span>${PLACEMENT_TEXT[def.placement]} · by a road</span></div>`);
      if (def.needsAdjacent) rows.push(`<div class="tip-row"><span>Bonus</span><span>×1 per adjacent ${NODES[def.needsAdjacent].name.toLowerCase()} (max 3)</span></div>`);
      html = `<div class="tip-head"><span class="big">${icon(id)}</span><b>${def.name}</b>${BUILD_ORDER.indexOf(id) < 9 ? `<kbd>${BUILD_ORDER.indexOf(id) + 1}</kbd>` : ''}</div>
        <p>${def.desc}</p>${rows.join('')}${locked ? `<div class="tip-lock">${icon('lock')} Unlocks when your island becomes a ${STAGES[def.stage].name}</div>` : ''}`;
    }
    tip.innerHTML = html;
    tip.classList.remove('hidden');
    const card = this.cards.get(id)!.root.getBoundingClientRect();
    const w = tip.offsetWidth;
    tip.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, card.left + card.width / 2 - w / 2))}px`;
  }

  private renderStage() {
    const g = this.game;
    const st = STAGES[g.stage];
    const next = STAGES[g.stage + 1];
    this.renderedStage = g.stage;
    const dots = STAGES.map((_, i) => `<span class="dot ${i <= g.stage ? 'on' : ''}"></span>`).join('');
    let html = `<div class="stage-title"><span class="emblem">${icon(STAGE_ICONS[g.stage])}</span>
        <div><div class="name">${st.name}</div><div class="lv">Stage ${g.stage + 1} of ${STAGES.length}</div></div>
        <button class="x collapse" data-action="collapse" title="Collapse">▾</button></div>
      <div class="dots">${dots}</div><div class="stage-body">`;
    if (st.cost && next) {
      html += `<div class="req-title">Grow into a <b>${next.name}</b></div><div class="reqs"></div>
        <div class="unlocks">${icon('star')} Unlocks: ${next.unlocks}</div>
        <button class="btn primary" data-action="stage">Expand the island</button>`;
    } else {
      html += `<div class="unlocks">${icon('star')} Your island is complete. This is the end of the demo, but you can keep building!</div>`;
    }
    html += `<button class="btn" data-action="tech">${icon('scroll')} Technologies <span class="price tech-count"></span></button></div>`;
    this.stageEl.innerHTML = html;
    this.stageEl.classList.toggle('collapsed', this.collapsed);
    this.stageRows = [];
    const reqs = this.stageEl.querySelector('.reqs');
    if (st.cost && reqs) {
      for (const [r, need] of costEntries(st.cost)) {
        const row = el('div', 'req');
        const val = el('span', 'v');
        const head = el('div', 'req-head');
        head.append(el('span', '', `${icon(r)} ${RESOURCES[r].name}`), val);
        const track = el('div', 'track');
        const bar = el('div', 'fill');
        track.appendChild(bar);
        const hint = el('div', 'req-hint hidden', 'Earn drachmae by building a Harbor on the coast and marking goods for sale.');
        row.append(head, track, hint);
        reqs.appendChild(row);
        this.stageRows.push({ r, need, val, bar, row, hint });
      }
    }
    this.stageBtn = this.stageEl.querySelector('[data-action="stage"]');
    this.techBtn = this.stageEl.querySelector('[data-action="tech"]')!;
  }

  private renderInfo(b: Building | null) {
    this.renderedInfo = b;
    this.infoEl.classList.toggle('hidden', !b);
    if (!b) return;
    const def = BUILDINGS[b.type];
    const rows: string[] = [];
    if (def.consumes) rows.push(`<div class="tip-row"><span>Uses</span><span>${ioHtml(def.consumes)} /s</span></div>`);
    if (def.produces) rows.push(`<div class="tip-row"><span>Makes</span><span>${ioHtml(def.produces)} /s</span></div>`);
    if (def.sells) rows.push(`<div class="tip-row"><span>Ships</span><span>${def.sells} goods/s</span></div>`);
    if (def.workers)
      rows.push(`<div class="tip-row"><span>Workers</span><span class="crew-n"></span></div>`);
    if (def.popCap) rows.push(`<div class="tip-row"><span>Houses</span><span>${icon('people')} ${def.popCap}</span></div>`);
    this.infoEl.innerHTML = `<div class="info-head"><span class="big">${icon(b.type)}</span><b>${def.name}</b>
        <button class="x eye" data-action="highlight" title="Highlight all of this type">${icon('eye')}</button>
        <button class="x" data-action="close">${icon('close')}</button></div>
      <p class="desc">${def.desc}</p>${rows.join('')}<div class="status"></div>
      <div class="info-actions">${this.game.canPause(b) ? '<button class="btn" data-action="pause"></button>' : ''}${
        b.type !== 'hall' ? `<button class="btn danger" data-action="demolish">Demolish ${icon('gold')} ${DEMOLISH_COST.building}</button>` : ''
      }</div>`;
    this.infoStatus = this.infoEl.querySelector('.status');
    if (def.sells) {
      // Market controls: choose which goods this island exports for drachmae.
      const market = el('div', 'market', `<div class="market-title">Goods for sale</div>`);
      for (const r of RESOURCE_IDS) {
        if (!RESOURCES[r].price) continue;
        market.insertAdjacentHTML(
          'beforeend',
          `<button class="sale" data-action="sell" data-r="${r}">${icon(r)}<span>${RESOURCES[r].name}</span><small class="price" data-r="${r}">${RESOURCES[r].price} ${icon('gold')}</small></button>`,
        );
      }
      this.infoStatus!.after(market);
    }
  }

  // ---------- events ----------
  private onStageClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    if (a === 'stage') this.game.upgradeStage();
    else if (a === 'tech') this.ctrl.openTech();
    else if (a === 'collapse') {
      this.collapsed = !this.collapsed;
      this.stageEl.classList.toggle('collapsed', this.collapsed);
    }
    this.update();
  }

  private onInfoClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    if (a === 'close') this.ctrl.select(null);
    else if (a === 'sell') {
      const r = (e.target as HTMLElement).closest<HTMLElement>('[data-r]')!.dataset.r as ResourceId;
      this.game.sell[r] = !this.game.sell[r];
      this.update();
    } else if (a === 'highlight' && this.ctrl.selected) {
      this.toggleHighlight(this.ctrl.selected.type);
    } else if (a === 'pause' && this.ctrl.selected) {
      this.game.togglePause(this.ctrl.selected);
      audio.play('click');
      this.update();
    } else if (a === 'demolish' && this.ctrl.selected) {
      if (this.game.demolish(this.ctrl.selected)) {
        audio.play('demolish');
        this.ctrl.select(null);
      } else audio.play('error');
    }
  }

  toast(text: string, kind: ToastKind = 'info') {
    const last = this.toastsEl.lastElementChild;
    if (last && !last.classList.contains('out') && last.textContent === text) return;
    const ic: IconId = kind === 'error' ? 'warning' : kind === 'good' ? 'star' : 'info';
    const t = el('div', `toast ${kind}`, `${icon(ic)}<span>${text}</span>`);
    this.toastsEl.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3600);
    while (this.toastsEl.children.length > 4) this.toastsEl.firstChild!.remove();
  }

  // ---------- per-frame update ----------
  update() {
    const g = this.game;
    let shown = 0;
    const unlocked = (r: ResourceId) => {
      const unlock = RESOURCES[r].stage;
      return unlock === undefined || g.stage >= unlock || g.res[r] >= 1;
    };
    for (const [r, c] of this.chips) {
      c.root.classList.toggle('hidden', !unlocked(r) || (RESOURCES[r].group !== 'core' && !this.pinned.has(r)));
      if (!c.root.classList.contains('hidden')) shown++;
      c.amt.textContent = fmt(g.res[r]);
      c.rate.textContent = fmtRate(g.rates[r]);
      c.rate.className = 'rate ' + (g.rates[r] < 0 ? 'neg' : 'pos');
      c.sell?.classList.toggle('on', g.sell[r]);
    }
    // Goods panel rows, and a warning dot on the button when a good is running out
    let short = false;
    const open = !this.goodsPanel.classList.contains('hidden');
    for (const [r, row] of this.goodsRows) {
      const on = unlocked(r);
      row.root.classList.toggle('hidden', !on);
      if (on && g.rates[r] < -0.01 && g.res[r] < 30) short = true;
      if (!open || !on) continue;
      row.amt.textContent = fmt(g.res[r]);
      row.rate.textContent = fmtRate(g.rates[r]);
      row.rate.className = 'g-rate ' + (g.rates[r] < -0.01 ? 'neg' : 'pos');
      row.sell?.classList.toggle('on', g.sell[r]);
      row.pin.classList.toggle('on', this.pinned.has(r));
    }
    if (open)
      this.goodsPanel.querySelectorAll<HTMLElement>('.goods-group').forEach((h) => {
        let n = h.nextElementSibling;
        let any = false;
        while (n && n.classList.contains('goods-row')) {
          if (!n.classList.contains('hidden')) any = true;
          n = n.nextElementSibling;
        }
        h.classList.toggle('hidden', !any);
      });
    this.goodsBtn.classList.toggle('alert', short);
    const many = shown > 9;
    $('resources').classList.toggle('many', many);
    document.querySelector('.brand')?.classList.toggle('crowded', many);
    const hungry = g.fed < 0.99 && g.pop > 0;
    if (!this.citizensEl.classList.contains('hidden')) this.renderCitizens();
    this.renderHighlightBar();
    for (const f of this.placeOpen) f();
    this.infoEl.querySelector('[data-action="highlight"]')?.classList.toggle('on', !!this.renderedInfo && this.ctrl.highlight.has(this.renderedInfo.type));
    $('pop').innerHTML = `<span class="ic">${icon('people')}</span><span class="nums"><span class="amt">${Math.floor(g.pop)}/${g.popCap()}</span><span class="rate ${hungry ? 'neg' : ''}">${hungry ? 'hungry!' : `${g.workersFree} idle`}</span></span>`;

    for (const [id, c] of this.cards) {
      let cost: Cost = {};
      let locked = false;
      if (id === 'road') cost = ROAD_COST;
      else if (id !== 'demolish') {
        const def = BUILDINGS[id];
        cost = g.costOf(id);
        locked = g.stage < def.stage || (!!def.maxCount && g.count(id) >= def.maxCount);
        const lockText = def.maxCount && g.count(id) >= def.maxCount ? 'Built' : `${icon('lock')} ${STAGES[def.stage].name}`;
        const key = locked ? lockText : JSON.stringify(cost) + JSON.stringify(costEntries(cost).map(([r, v]) => g.res[r] >= v));
        if (key !== c.costKey) {
          c.costKey = key;
          c.costEl.innerHTML = locked ? `<span class="lock">${lockText}</span>` : costHtml(g, cost);
        }
      }
      if (id === 'road' && !c.costKey) {
        c.costKey = 'road';
        c.costEl.innerHTML = costHtml(g, ROAD_COST);
      }
      c.root.classList.toggle('locked', locked);
      c.root.classList.toggle('poor', !locked && !g.canAfford(cost));
      c.root.classList.toggle('active', this.ctrl.buildType === id);
    }
    this.tabs.forEach((t, i) => {
      const anyOpen = CATEGORIES[i].items.some((id) => id === 'road' || id === 'demolish' || g.stage >= BUILDINGS[id].stage);
      t.classList.toggle('dim', !anyOpen);
    });
    if (this.hovered) this.renderTooltip();

    if (this.renderedStage !== g.stage) this.renderStage();
    for (const row of this.stageRows) {
      const have = Math.min(g.res[row.r], row.need);
      row.val.textContent = `${fmt(have)} / ${fmt(row.need)}`;
      row.bar.style.width = `${(have / row.need) * 100}%`;
      row.row.classList.toggle('done', g.res[row.r] >= row.need);
      if (row.r === 'gold') row.hint.classList.toggle('hidden', g.count('harbor') > 0 || g.res.gold >= row.need);
    }
    const sc = STAGES[g.stage].cost;
    if (this.stageBtn) this.stageBtn.disabled = !sc || !g.canAfford(sc);
    // Only touch the DOM when it changes, so clicks on the button are never lost.
    const ready = TECHS.filter((t) => g.techState(t.id) === 'available' && g.canAfford(t.cost)).length;
    const count = this.techBtn.querySelector<HTMLElement>('.tech-count')!;
    const label = ready ? `${ready} ready` : `${g.techs.size}/${TECHS.length}`;
    if (count.textContent !== label) count.textContent = label;
    this.techBtn.classList.toggle('glow', ready > 0);

    if (this.renderedInfo !== this.ctrl.selected) this.renderInfo(this.ctrl.selected);
    this.infoEl.querySelectorAll<HTMLElement>('.sale').forEach((b) => b.classList.toggle('on', g.sell[b.dataset.r as ResourceId]));
    this.infoEl.querySelectorAll<HTMLElement>('.sale .price').forEach((p) => {
      const v = String(+g.price(p.dataset.r as ResourceId).toFixed(1));
      if (p.dataset.v !== v) {
        p.dataset.v = v;
        p.innerHTML = `${v} ${icon('gold')}`;
      }
    });
    const b = this.renderedInfo;
    if (b && this.infoStatus) {
      const def = BUILDINGS[b.type];
      let s = '';
      let cls = 'ok';
      if (b.type === 'hall') s = `${icon('people')} Houses ${g.popCap() - g.buildings.filter((o) => o.status !== 'noRoad').reduce((n, o) => n + (BUILDINGS[o.type].popCap ?? 0), 0)} people. Expand the island from the panel on the left.`;
      else if (b.status === 'noRoad') {
        s = `${icon('noroad')} Not connected. Build a road (R) from here to the Agora.`;
        cls = 'bad';
      } else if (b.status === 'paused') {
        s = `${icon('pause')} Paused: its workers help elsewhere and it uses no materials.`;
        cls = 'paused';
      } else if (b.status === 'noWorkers') {
        s = `${icon('sleep')} Not enough workers. Build cottages and keep people fed.`;
        cls = 'bad';
      } else if (b.status === 'noNodes' && def.needsAdjacent) {
        s = `${icon('warning')} No ${NODES[def.needsAdjacent].plural} left next to it: it cannot work. Move it or demolish it.`;
        cls = 'bad';
      } else if (b.status === 'noInput') {
        s = `${icon('warning')} Missing input materials.`;
        cls = 'bad';
      } else if (def.workers || def.sells) s = `${icon('check')} Working at ${Math.round(b.eff * 100)}%`;
      else s = `${icon('check')} Connected`;
      if (def.needsAdjacent && b.type !== 'hall')
        s += `<br><small>${NODES[def.needsAdjacent].name}s nearby: ${g.adjacentNodes(b.x, b.y, def.needsAdjacent)} / 3</small>`;
      if (def.workers && !def.depot && b.haul >= 0 && !b.paused) {
        const loss = Math.round(g.haulLoss(b) * 100);
        const way = TRANSPORT_TIERS[g.transportTier].name.toLowerCase();
        s += `<br><small>${icon('cart')} ${b.haul} road tiles to a depot by ${way}${loss ? `: <b class="neg">-${loss}%</b>. A storehouse nearby helps.` : ''}</small>`;
      }
      const pause = this.infoEl.querySelector<HTMLElement>('[data-action="pause"]');
      const label = b.paused ? `${icon('play')} Resume` : `${icon('pause')} Pause`;
      if (pause && pause.dataset.label !== label) {
        pause.dataset.label = label;
        pause.innerHTML = label;
      }
      const crew = this.infoEl.querySelector('.crew-n');
      if (crew) crew.innerHTML = `${icon('worker')} ${b.assigned} / ${def.workers}`;
      this.infoStatus.className = `status ${cls}`;
      this.infoStatus.innerHTML = s;
    }
  }
}
