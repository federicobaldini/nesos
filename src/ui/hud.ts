// DOM overlay: resource bar, build menu, stage panel, building info and toasts.
import {
  BUILDINGS,
  BUILD_ORDER,
  NODES,
  RESOURCE_IDS,
  RESOURCES,
  STAGES,
  type BuildingId,
  type Tool,
  type Cost,
  type ResourceId,
} from '../game/defs';
import { audio } from '../audio/audio';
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

interface CostSpan {
  r: ResourceId;
  el: HTMLSpanElement;
}

function costRow(parent: HTMLElement, cost: Cost): CostSpan[] {
  parent.innerHTML = '';
  return costEntries(cost).map(([r, v]) => {
    const s = el('span', 'cost', `${RESOURCES[r].icon}${fmt(v)}`);
    parent.appendChild(s);
    return { r, el: s };
  });
}

export class Hud {
  private chips = new Map<ResourceId, { amt: HTMLElement; rate: HTMLElement; sell?: HTMLButtonElement }>();
  private popEl!: HTMLElement;
  private cards = new Map<
    BuildingId,
    { root: HTMLButtonElement; costEl: HTMLElement; costKey: string; spans: CostSpan[]; lock: HTMLElement }
  >();
  private toolCards = new Map<Tool, HTMLButtonElement>();
  private stageEl = document.getElementById('stage-panel')!;
  private infoEl = document.getElementById('info-panel')!;
  private toastsEl = document.getElementById('toasts')!;
  private stageRows: { r: ResourceId; need: number; val: HTMLElement; row: HTMLElement }[] = [];
  private stageBtn: HTMLButtonElement | null = null;
  private toolBtn!: HTMLButtonElement;
  private renderedStage = -1;
  private renderedInfo: Building | null = null;
  private infoStatus: HTMLElement | null = null;

  constructor(
    private game: Game,
    private ctrl: Controller,
  ) {
    this.buildTopBar();
    this.buildBuildBar();
    this.stageEl.addEventListener('click', (e) => this.onStageClick(e));
    this.infoEl.addEventListener('click', (e) => this.onInfoClick(e));
  }

  // ---------- construction ----------
  private buildTopBar() {
    const bar = document.getElementById('topbar')!;
    for (const r of RESOURCE_IDS) {
      const def = RESOURCES[r];
      const chip = el('div', 'chip');
      chip.title = def.price ? `${def.name} — sells for ${def.price} 🪙 each` : def.name;
      chip.appendChild(el('span', 'ic', def.icon));
      const amt = el('span', 'amt', '0');
      const rate = el('span', 'rate');
      chip.append(amt, rate);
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
      this.chips.set(r, { amt, rate, sell });
    }
    const pop = el('div', 'chip');
    pop.title = 'Population / max — idle workers';
    this.popEl = el('span', 'amt');
    pop.append(el('span', 'ic', '👥'), this.popEl);
    bar.appendChild(pop);
    const mute = el('button', 'chip icon-btn');
    const label = () => (mute.textContent = audio.musicVolume > 0 ? '🎵' : '🔇');
    label();
    mute.title = 'Toggle music';
    mute.addEventListener('click', () => {
      audio.setMusicVolume(audio.musicVolume > 0 ? 0 : 0.5);
      label();
    });
    bar.appendChild(mute);
  }

  private buildBuildBar() {
    const bar = document.getElementById('buildbar')!;
    const tools: [Tool, string, string, string, string][] = [
      ['road', 'R', '🛤️', 'Road', 'Buildings must touch a road linked to the Town Hall to work. Drag to paint.'],
      ['bulldoze', 'X', '🚜', 'Bulldoze', 'Remove roads, buildings (50% refund), trees and rocks (+5 resources). Drag to clear.'],
    ];
    for (const [id, key, icon, name, desc] of tools) {
      const root = el('button', 'card tool');
      root.title = desc;
      root.innerHTML = `<span class="key">${key}</span><span class="big">${icon}</span><span class="name">${name}</span>`;
      const costEl = el('span', 'costs');
      if (id === 'road') costRow(costEl, ROAD_COST);
      root.appendChild(costEl);
      root.addEventListener('click', () => this.ctrl.setBuild(this.ctrl.buildType === id ? null : id));
      bar.appendChild(root);
      this.toolCards.set(id, root);
    }
    BUILD_ORDER.forEach((id, i) => {
      const def = BUILDINGS[id];
      const root = el('button', 'card');
      root.title = def.desc;
      root.innerHTML = `<span class="key">${i + 1}</span><span class="big">${def.icon}</span><span class="name">${def.name}</span>`;
      const costEl = el('span', 'costs');
      const lock = el('span', 'lock', `🔒 ${STAGES[def.stage].name}`);
      root.append(costEl, lock);
      root.addEventListener('click', () => this.ctrl.setBuild(this.ctrl.buildType === id ? null : id));
      bar.appendChild(root);
      this.cards.set(id, { root, costEl, costKey: '', spans: [], lock });
    });
  }

  private renderStage() {
    const g = this.game;
    const st = STAGES[g.stage];
    const next = STAGES[g.stage + 1];
    this.renderedStage = g.stage;
    const dots = STAGES.map((_, i) => `<span class="dot ${i <= g.stage ? 'on' : ''}"></span>`).join('');
    let html = `<div class="stage-title"><span>${st.name}</span><span class="lv">Stage ${g.stage + 1}/${STAGES.length}</span></div>
      <div class="dots">${dots}</div>`;
    if (st.cost && next) {
      html += `<div class="req-title">Grow into a <b>${next.name}</b></div><div class="reqs"></div>
        <div class="unlocks">Unlocks: ${next.unlocks}</div>
        <button class="btn primary" data-action="stage">Expand the island</button>`;
    } else {
      html += `<div class="unlocks">Your island is complete — this is the end of the demo. Keep building!</div>`;
    }
    html += `<button class="btn" data-action="tools"></button>
      <button class="link" data-action="reset">New game</button>`;
    this.stageEl.innerHTML = html;
    this.stageRows = [];
    const reqs = this.stageEl.querySelector('.reqs');
    if (st.cost && reqs) {
      for (const [r, need] of costEntries(st.cost)) {
        const row = el('div', 'req');
        const val = el('span', 'v');
        row.append(el('span', '', `${RESOURCES[r].icon} ${RESOURCES[r].name}`), val);
        reqs.appendChild(row);
        this.stageRows.push({ r, need, val, row });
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
    let extra = '';
    if (def.produces || def.consumes) {
      const fmtC = (c: Cost) =>
        costEntries(c)
          .map(([r, v]) => `${RESOURCES[r].icon}${v}`)
          .join(' ');
      extra = `<div class="io">${def.consumes ? fmtC(def.consumes) + ' → ' : ''}${def.produces ? fmtC(def.produces) : ''} <small>/s base</small></div>`;
    }
    if (def.workers) extra += `<div class="io">👷 ${def.workers} worker${def.workers > 1 ? 's' : ''}</div>`;
    this.infoEl.innerHTML = `<div class="info-head"><span class="big">${def.icon}</span><b>${def.name}</b>
        <button class="x" data-action="close">✕</button></div>
      <p class="desc">${def.desc}</p>${extra}<div class="status"></div>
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
    }
    else if (a === 'reset') this.ctrl.reset();
    this.update();
  }

  private onInfoClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    if (a === 'close') this.ctrl.select(null);
    else if (a === 'demolish' && this.ctrl.selected) {
      this.game.demolish(this.ctrl.selected);
      this.ctrl.select(null);
    }
  }

  toast(text: string, kind: ToastKind = 'info') {
    const t = el('div', `toast ${kind}`, text);
    this.toastsEl.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3000);
    while (this.toastsEl.children.length > 4) this.toastsEl.firstChild!.remove();
  }

  // ---------- per-frame update ----------
  update() {
    const g = this.game;
    for (const [r, c] of this.chips) {
      c.amt.textContent = fmt(g.res[r]);
      const rate = fmtRate(g.rates[r]);
      c.rate.textContent = rate;
      c.rate.className = 'rate ' + (g.rates[r] < 0 ? 'neg' : 'pos');
      c.sell?.classList.toggle('on', g.sell[r]);
    }
    const hungry = g.fed < 0.99 && g.pop > 0;
    this.popEl.innerHTML = `${Math.floor(g.pop)}/${g.popCap()} <small>· ${g.workersFree} idle</small>${hungry ? ' <span class="warn">hungry!</span>' : ''}`;

    for (const [id, c] of this.cards) {
      const def = BUILDINGS[id];
      const locked = g.stage < def.stage;
      const maxed = !!def.maxCount && g.count(id) >= def.maxCount;
      const cost = g.costOf(id);
      const key = JSON.stringify(cost);
      if (key !== c.costKey) {
        c.costKey = key;
        c.spans = costRow(c.costEl, cost);
      }
      for (const s of c.spans) s.el.classList.toggle('short', g.res[s.r] < (cost[s.r] ?? 0));
      c.root.classList.toggle('locked', locked || maxed);
      c.root.classList.toggle('poor', !locked && !g.canAfford(cost));
      c.root.classList.toggle('active', this.ctrl.buildType === id);
      c.lock.textContent = maxed ? 'Built' : `🔒 ${STAGES[def.stage].name}`;
      c.root.disabled = locked || maxed;
    }

    for (const [id, root] of this.toolCards) root.classList.toggle('active', this.ctrl.buildType === id);
    if (this.renderedStage !== g.stage) this.renderStage();
    for (const row of this.stageRows) {
      row.val.textContent = `${fmt(Math.min(g.res[row.r], row.need))}/${fmt(row.need)}`;
      row.row.classList.toggle('done', g.res[row.r] >= row.need);
    }
    const sc = STAGES[g.stage].cost;
    if (this.stageBtn) this.stageBtn.disabled = !sc || !g.canAfford(sc);
    const tc = g.toolCost();
    const toolHtml = tc
      ? `⚒️ Better tools <small>(×${g.clickPower * 2} per click)</small> · 🪙${fmt(tc.gold!)}`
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
      if (b.status === 'noRoad') s = `🚧 Not connected — build a road (R) from here to the Town Hall`;
      else if (b.status === 'noWorkers') s = `💤 Not enough workers — build cottages and keep people fed`;
      else if (b.status === 'noInput') s = `❗ Missing input materials`;
      else if (def.workers || def.sells) s = `✅ Working at ${Math.round(b.eff * 100)}%`;
      if (def.needsAdjacent) s += `<br>${NODES[def.needsAdjacent].name}s nearby: ${g.adjacentNodes(b.x, b.y, def.needsAdjacent)} (max 3)`;
      if (b.type === 'hall') s = `👥 Houses ${[3, 5, 8, 12][g.stage]} people. Click "Expand the island" on the left to grow.`;
      this.infoStatus.innerHTML = s;
    }
  }
}
