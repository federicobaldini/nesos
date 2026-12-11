// DOM overlay: resource bar, categorized build menu with tooltips, stage panel, building info and toasts.
import { audio } from '../audio/audio';
import {
  BUILDINGS,
  BUILD_ORDER,
  NODES,
  RESOURCE_IDS,
  RESOURCES,
  STAGES,
  type BuildingId,
  type Cost,
  type ResourceId,
  type Tool,
} from '../game/defs';
import { ROAD_COST, costEntries, type Building, type Game, type ToastKind } from '../game/game';

export interface Controller {
  buildType: Tool | null;
  selected: Building | null;
  setBuild(id: Tool | null): void;
  select(b: Building | null): void;
  reset(): void;
}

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

const STAGE_ICONS = ['⛺', '🏘️', '⛪', '🏛️'];

/** Resources that only appear in the top bar once they become relevant. */
const RESOURCE_UNLOCK: Partial<Record<ResourceId, number>> = { oil: 1, planks: 1, terracotta: 2 };

interface Category {
  name: string;
  icon: string;
  items: Tool[];
}
const CATEGORIES: Category[] = [
  { name: 'Roads', icon: '🛤️', items: ['road', 'bulldoze'] },
  { name: 'Homes', icon: '🏠', items: ['house'] },
  { name: 'Food', icon: '🐟', items: ['garden', 'fishery'] },
  { name: 'Resources', icon: '🪓', items: ['woodcutter', 'quarry', 'olivegrove'] },
  { name: 'Workshops', icon: '🏺', items: ['oilpress', 'sawmill', 'kiln'] },
  { name: 'Trade', icon: '⚓', items: ['harbor', 'lighthouse'] },
];

const TOOL_INFO: Record<'road' | 'bulldoze', { name: string; icon: string; key: string; desc: string }> = {
  road: {
    name: 'Road',
    icon: '🛤️',
    key: 'R',
    desc: 'Every building must touch a road linked to the Town Hall to work. Click and drag to paint.',
  },
  bulldoze: {
    name: 'Bulldozer',
    icon: '🚜',
    key: 'X',
    desc: 'Removes roads and buildings (50% refund). Also clears pines and rocks (+5 resources). Drag to clear.',
  },
};

const PLACEMENT_TEXT = { land: 'Anywhere on land', grass: 'On grass (not sand)', coast: 'On the coast' };

function costHtml(game: Game, cost: Cost) {
  return costEntries(cost)
    .map(([r, v]) => `<span class="cost ${game.res[r] < v ? 'short' : ''}">${RESOURCES[r].icon}${fmt(v)}</span>`)
    .join('');
}

function ioHtml(c: Cost) {
  return costEntries(c)
    .map(([r, v]) => `${RESOURCES[r].icon} ${v}`)
    .join(' + ');
}

export class Hud {
  private chips = new Map<ResourceId, { root: HTMLElement; amt: HTMLElement; rate: HTMLElement; sell?: HTMLButtonElement }>();
  private cards = new Map<Tool, { root: HTMLButtonElement; costEl: HTMLElement; costKey: string }>();
  private tabs: HTMLButtonElement[] = [];
  private tab = 0;
  private hovered: Tool | null = null;
  private stageEl = $('stage-panel');
  private infoEl = $('info-panel');
  private tooltipEl = $('build-tooltip');
  private toastsEl = $('toasts');
  private stageRows: { r: ResourceId; need: number; val: HTMLElement; bar: HTMLElement; row: HTMLElement }[] = [];
  private stageBtn: HTMLButtonElement | null = null;
  private toolBtn!: HTMLButtonElement;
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
    this.stageEl.addEventListener('click', (e) => this.onStageClick(e));
    this.infoEl.addEventListener('click', (e) => this.onInfoClick(e));
  }

  // ---------- construction ----------
  private buildTopBar() {
    const bar = $('resources');
    for (const r of RESOURCE_IDS) {
      const def = RESOURCES[r];
      const chip = el('div', 'chip res');
      chip.title = def.price ? `${def.name} · sells for ${def.price} 🪙 each` : def.name;
      chip.appendChild(el('span', 'ic', def.icon));
      const amt = el('span', 'amt', '0');
      const rate = el('span', 'rate');
      const nums = el('span', 'nums');
      nums.append(amt, rate);
      chip.appendChild(nums);
      let sell: HTMLButtonElement | undefined;
      if (def.price > 0) {
        sell = el('button', 'sell', '💰');
        sell.title = `Sell ${def.name.toLowerCase()} at harbors`;
        sell.addEventListener('click', () => {
          this.game.sell[r] = !this.game.sell[r];
          this.update();
        });
        chip.appendChild(sell);
      }
      bar.appendChild(chip);
      this.chips.set(r, { root: chip, amt, rate, sell });
    }
    const music = $('btn-music');
    const label = () => (music.textContent = audio.musicVolume > 0 ? '🎵' : '🔇');
    label();
    music.addEventListener('click', () => {
      audio.setMusicVolume(audio.musicVolume > 0 ? 0 : 0.5);
      label();
    });
  }

  private buildMenu() {
    const tabsEl = $('build-tabs');
    CATEGORIES.forEach((c, i) => {
      const t = el('button', 'tab', `<span>${c.icon}</span> ${c.name}`);
      t.addEventListener('click', () => this.showTab(i));
      tabsEl.appendChild(t);
      this.tabs.push(t);
    });
    const bar = $('buildbar');
    for (const c of CATEGORIES)
      for (const id of c.items) {
        const info = id === 'road' || id === 'bulldoze' ? TOOL_INFO[id] : null;
        const def = info ? null : BUILDINGS[id as BuildingId];
        const key = info ? info.key : String(BUILD_ORDER.indexOf(id as BuildingId) + 1);
        const root = el('button', 'card');
        root.innerHTML = `<span class="key">${key}</span><span class="big">${info?.icon ?? def!.icon}</span><span class="name">${info?.name ?? def!.name}</span>`;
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
    if (id === 'road' || id === 'bulldoze') {
      const info = TOOL_INFO[id];
      html = `<div class="tip-head"><span class="big">${info.icon}</span><b>${info.name}</b><kbd>${info.key}</kbd></div>
        <p>${info.desc}</p>${id === 'road' ? `<div class="tip-row"><span>Cost per tile</span><span>${costHtml(g, ROAD_COST)}</span></div>` : ''}`;
    } else {
      const def = BUILDINGS[id];
      const locked = g.stage < def.stage;
      const rows: string[] = [];
      rows.push(`<div class="tip-row"><span>Cost</span><span>${costHtml(g, g.costOf(id))}</span></div>`);
      if (def.workers) rows.push(`<div class="tip-row"><span>Workers</span><span>👷 ${def.workers}</span></div>`);
      if (def.popCap) rows.push(`<div class="tip-row"><span>Houses</span><span>👥 +${def.popCap}</span></div>`);
      if (def.consumes) rows.push(`<div class="tip-row"><span>Uses</span><span>${ioHtml(def.consumes)} /s</span></div>`);
      if (def.produces) rows.push(`<div class="tip-row"><span>Makes</span><span>${ioHtml(def.produces)} /s</span></div>`);
      if (def.sells) rows.push(`<div class="tip-row"><span>Ships</span><span>${def.sells} goods/s</span></div>`);
      rows.push(`<div class="tip-row"><span>Place</span><span>${PLACEMENT_TEXT[def.placement]} · by a road</span></div>`);
      if (def.needsAdjacent) rows.push(`<div class="tip-row"><span>Bonus</span><span>×1 per adjacent ${NODES[def.needsAdjacent].name.toLowerCase()} (max 3)</span></div>`);
      html = `<div class="tip-head"><span class="big">${def.icon}</span><b>${def.name}</b><kbd>${BUILD_ORDER.indexOf(id) + 1}</kbd></div>
        <p>${def.desc}</p>${rows.join('')}${locked ? `<div class="tip-lock">🔒 Unlocks when your island becomes a ${STAGES[def.stage].name}</div>` : ''}`;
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
    let html = `<div class="stage-title"><span class="emblem">${STAGE_ICONS[g.stage]}</span>
        <div><div class="name">${st.name}</div><div class="lv">Stage ${g.stage + 1} of ${STAGES.length}</div></div>
        <button class="x collapse" data-action="collapse" title="Collapse">▾</button></div>
      <div class="dots">${dots}</div><div class="stage-body">`;
    if (st.cost && next) {
      html += `<div class="req-title">Grow into a <b>${next.name}</b></div><div class="reqs"></div>
        <div class="unlocks">✨ Unlocks: ${next.unlocks}</div>
        <button class="btn primary" data-action="stage">Expand the island</button>`;
    } else {
      html += `<div class="unlocks">🎉 Your island is complete. This is the end of the demo, but you can keep building!</div>`;
    }
    html += `<button class="btn" data-action="tools"></button></div>`;
    this.stageEl.innerHTML = html;
    this.stageEl.classList.toggle('collapsed', this.collapsed);
    this.stageRows = [];
    const reqs = this.stageEl.querySelector('.reqs');
    if (st.cost && reqs) {
      for (const [r, need] of costEntries(st.cost)) {
        const row = el('div', 'req');
        const val = el('span', 'v');
        const head = el('div', 'req-head');
        head.append(el('span', '', `${RESOURCES[r].icon} ${RESOURCES[r].name}`), val);
        const track = el('div', 'track');
        const bar = el('div', 'fill');
        track.appendChild(bar);
        row.append(head, track);
        reqs.appendChild(row);
        this.stageRows.push({ r, need, val, bar, row });
      }
    }
    this.stageBtn = this.stageEl.querySelector('[data-action="stage"]');
    this.toolBtn = this.stageEl.querySelector('[data-action="tools"]')!;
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
    if (def.workers) rows.push(`<div class="tip-row"><span>Workers</span><span>👷 ${def.workers}</span></div>`);
    if (def.popCap) rows.push(`<div class="tip-row"><span>Houses</span><span>👥 ${def.popCap}</span></div>`);
    this.infoEl.innerHTML = `<div class="info-head"><span class="big">${def.icon}</span><b>${def.name}</b>
        <button class="x" data-action="close">✕</button></div>
      <p class="desc">${def.desc}</p>${rows.join('')}<div class="status"></div>
      ${b.type !== 'hall' ? '<button class="btn danger" data-action="demolish">Demolish (50% refund)</button>' : ''}`;
    this.infoStatus = this.infoEl.querySelector('.status');
  }

  // ---------- events ----------
  private onStageClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    if (a === 'stage') this.game.upgradeStage();
    else if (a === 'tools') {
      const lv = this.game.toolLevel;
      this.game.upgradeTools();
      if (this.game.toolLevel > lv) audio.play('coin');
    } else if (a === 'collapse') {
      this.collapsed = !this.collapsed;
      this.stageEl.classList.toggle('collapsed', this.collapsed);
    }
    this.update();
  }

  private onInfoClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    if (a === 'close') this.ctrl.select(null);
    else if (a === 'demolish' && this.ctrl.selected) {
      this.game.demolish(this.ctrl.selected);
      audio.play('demolish');
      this.ctrl.select(null);
    }
  }

  toast(text: string, kind: ToastKind = 'info') {
    const icon = kind === 'error' ? '⚠️' : kind === 'good' ? '✨' : '💡';
    const t = el('div', `toast ${kind}`, `<span>${icon}</span><span>${text}</span>`);
    this.toastsEl.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3600);
    while (this.toastsEl.children.length > 4) this.toastsEl.firstChild!.remove();
  }

  // ---------- per-frame update ----------
  update() {
    const g = this.game;
    for (const [r, c] of this.chips) {
      const unlock = RESOURCE_UNLOCK[r];
      c.root.classList.toggle('hidden', unlock !== undefined && g.stage < unlock && g.res[r] < 1);
      c.amt.textContent = fmt(g.res[r]);
      c.rate.textContent = fmtRate(g.rates[r]);
      c.rate.className = 'rate ' + (g.rates[r] < 0 ? 'neg' : 'pos');
      c.sell?.classList.toggle('on', g.sell[r]);
    }
    const hungry = g.fed < 0.99 && g.pop > 0;
    $('pop').innerHTML = `<span class="ic">👥</span><span class="nums"><span class="amt">${Math.floor(g.pop)}/${g.popCap()}</span><span class="rate ${hungry ? 'neg' : ''}">${hungry ? 'hungry!' : `${g.workersFree} idle`}</span></span>`;

    for (const [id, c] of this.cards) {
      let cost: Cost = {};
      let locked = false;
      if (id === 'road') cost = ROAD_COST;
      else if (id !== 'bulldoze') {
        const def = BUILDINGS[id];
        cost = g.costOf(id);
        locked = g.stage < def.stage || (!!def.maxCount && g.count(id) >= def.maxCount);
        const lockText = def.maxCount && g.count(id) >= def.maxCount ? 'Built' : `🔒 ${STAGES[def.stage].name}`;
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
      const anyOpen = CATEGORIES[i].items.some((id) => id === 'road' || id === 'bulldoze' || g.stage >= BUILDINGS[id].stage);
      t.classList.toggle('dim', !anyOpen);
    });
    if (this.hovered) this.renderTooltip();

    if (this.renderedStage !== g.stage) this.renderStage();
    for (const row of this.stageRows) {
      const have = Math.min(g.res[row.r], row.need);
      row.val.textContent = `${fmt(have)} / ${fmt(row.need)}`;
      row.bar.style.width = `${(have / row.need) * 100}%`;
      row.row.classList.toggle('done', g.res[row.r] >= row.need);
    }
    const sc = STAGES[g.stage].cost;
    if (this.stageBtn) this.stageBtn.disabled = !sc || !g.canAfford(sc);
    const tc = g.toolCost();
    const toolHtml = tc
      ? `⚒️ Better tools <small>×${g.clickPower * 2} per click</small> <span class="price">🪙${fmt(tc.gold!)}</span>`
      : '⚒️ Tools maxed out';
    // Only touch the DOM when it changes, so clicks on the button are never lost.
    if (this.toolBtn.dataset.html !== toolHtml) {
      this.toolBtn.dataset.html = toolHtml;
      this.toolBtn.innerHTML = toolHtml;
    }
    this.toolBtn.disabled = !tc || !g.canAfford(tc);

    if (this.renderedInfo !== this.ctrl.selected) this.renderInfo(this.ctrl.selected);
    const b = this.renderedInfo;
    if (b && this.infoStatus) {
      const def = BUILDINGS[b.type];
      let s = '';
      let cls = 'ok';
      if (b.type === 'hall') s = `👥 Houses ${g.popCap() - g.buildings.filter((o) => o.status !== 'noRoad').reduce((n, o) => n + (BUILDINGS[o.type].popCap ?? 0), 0)} people. Expand the island from the panel on the left.`;
      else if (b.status === 'noRoad') {
        s = '🚧 Not connected. Build a road (R) from here to the Town Hall.';
        cls = 'bad';
      } else if (b.status === 'noWorkers') {
        s = '💤 Not enough workers. Build cottages and keep people fed.';
        cls = 'bad';
      } else if (b.status === 'noInput') {
        s = '❗ Missing input materials.';
        cls = 'bad';
      } else if (def.workers || def.sells) s = `✅ Working at ${Math.round(b.eff * 100)}%`;
      else s = '✅ Connected';
      if (def.needsAdjacent && b.type !== 'hall')
        s += `<br><small>${NODES[def.needsAdjacent].name}s nearby: ${g.adjacentNodes(b.x, b.y, def.needsAdjacent)} / 3</small>`;
      this.infoStatus.className = `status ${cls}`;
      this.infoStatus.innerHTML = s;
    }
  }
}
