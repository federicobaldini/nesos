// Info panel for the selected building: what it does, its live status, and pause, demolish, highlight and market controls.
import { audio } from '../audio/audio';
import { BUILDINGS, DEMOLISH_COST, MAX_ADJACENT_NODES, NODES, RESOURCE_IDS, RESOURCES, TRANSPORT_TIERS, type BuildingId, type ResourceId } from '../game/defs';
import type { Game } from '../game/game';
import type { Building } from '../game/types';
import { ioRows } from './buildMenu';
import { $, el, setHtml, tipRow } from './dom';
import { icon } from './icons';

/** What the info panel needs from the input controller. */
export interface Selection {
  readonly selected: Building | null;
  select(b: Building | null): void;
  readonly highlight: Set<BuildingId>;
}

export class InfoPanel {
  private root = $('info-panel');
  private rendered: Building | null = null;
  private statusEl: HTMLElement | null = null;

  constructor(
    private game: Game,
    private sel: Selection,
    private toggleHighlight: (id: BuildingId) => void,
    private refresh: () => void,
  ) {
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  private onClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    const a = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    const b = this.sel.selected;
    if (a === 'close') this.sel.select(null);
    else if (a === 'sell') {
      const r = target.closest<HTMLElement>('[data-r]')!.dataset.r as ResourceId;
      this.game.sell[r] = !this.game.sell[r];
      this.refresh();
    } else if (a === 'highlight' && b) this.toggleHighlight(b.type);
    else if (a === 'pause' && b) {
      this.game.togglePause(b);
      audio.play('click');
      this.refresh();
    } else if (a === 'demolish' && b) {
      if (this.game.demolish(b)) {
        audio.play('demolish');
        this.sel.select(null);
      } else audio.play('error');
    }
  }

  private render(b: Building | null) {
    this.rendered = b;
    this.root.classList.toggle('hidden', !b);
    if (!b) return;
    const def = BUILDINGS[b.type];
    const rows = ioRows(def.consumes, def.produces, def.sells);
    if (def.workers) rows.push(`<div class="tip-row"><span>Workers</span><span class="crew-n"></span></div>`);
    if (def.popCap) rows.push(tipRow('Houses', `${icon('people')} ${def.popCap}`));
    const pause = this.game.canPause(b) ? '<button class="btn" data-action="pause"></button>' : '';
    const demolish = b.type !== 'hall' ? `<button class="btn danger" data-action="demolish">Demolish ${icon('gold')} ${DEMOLISH_COST.building}</button>` : '';
    this.root.innerHTML = `<div class="info-head"><span class="big">${icon(b.type)}</span><b>${def.name}</b>
        <button class="x eye" data-action="highlight" title="Highlight all of this type">${icon('eye')}</button>
        <button class="x" data-action="close">${icon('close')}</button></div>
      <p class="desc">${def.desc}</p>${rows.join('')}<div class="status"></div>
      <div class="info-actions">${pause}${demolish}</div>`;
    this.statusEl = this.root.querySelector('.status');
    if (def.sells) this.statusEl!.after(this.buildMarket());
  }

  /** Market controls: choose which goods this island exports for drachmae. */
  private buildMarket() {
    const market = el('div', 'market', `<div class="market-title">Goods for sale</div>`);
    for (const r of RESOURCE_IDS) {
      if (!RESOURCES[r].price) continue;
      market.insertAdjacentHTML(
        'beforeend',
        `<button class="sale" data-action="sell" data-r="${r}">${icon(r)}<span>${RESOURCES[r].name}</span><small class="price" data-r="${r}">${RESOURCES[r].price} ${icon('gold')}</small></button>`,
      );
    }
    return market;
  }

  update() {
    const g = this.game;
    if (this.rendered !== this.sel.selected) this.render(this.sel.selected);
    this.root.querySelector('[data-action="highlight"]')?.classList.toggle('on', !!this.rendered && this.sel.highlight.has(this.rendered.type));
    this.root.querySelectorAll<HTMLElement>('.sale').forEach((b) => b.classList.toggle('on', g.sell[b.dataset.r as ResourceId]));
    this.root.querySelectorAll<HTMLElement>('.sale .price').forEach((p) => {
      const v = String(+g.bonuses.price(p.dataset.r as ResourceId).toFixed(1));
      if (p.dataset.v === v) return;
      p.dataset.v = v;
      setHtml(p, `${v} ${icon('gold')}`);
    });
    const b = this.rendered;
    if (b && this.statusEl) this.updateStatus(b, this.statusEl);
  }

  private updateStatus(b: Building, statusEl: HTMLElement) {
    const def = BUILDINGS[b.type];
    const [text, cls] = this.statusLine(b);
    const s = text + this.detailLines(b);
    const pause = this.root.querySelector<HTMLElement>('[data-action="pause"]');
    const label = b.paused ? `${icon('play')} Resume` : `${icon('pause')} Pause`;
    if (pause && pause.dataset.label !== label) {
      pause.dataset.label = label;
      setHtml(pause, label);
    }
    const crew = this.root.querySelector('.crew-n');
    if (crew) setHtml(crew, `${icon('worker')} ${b.assigned} / ${def.workers}`);
    statusEl.className = `status ${cls}`;
    setHtml(statusEl, s);
  }

  /** The main status sentence and its style. */
  private statusLine(b: Building): [string, 'ok' | 'bad' | 'paused'] {
    const g = this.game;
    const def = BUILDINGS[b.type];
    if (b.type === 'hall') {
      const homes = g.buildings.filter((o) => o.status !== 'noRoad').reduce((n, o) => n + (BUILDINGS[o.type].popCap ?? 0), 0);
      return [`${icon('people')} Houses ${g.popCap() - homes} people. Expand the island from the panel on the left.`, 'ok'];
    }
    if (def.decor) return [`${icon('star')} An ornament: it needs no road and no workers.`, 'ok'];
    switch (b.status) {
      case 'noRoad':
        return [`${icon('noroad')} Not connected. Build a road (R) from here to the Agora.`, 'bad'];
      case 'paused':
        return [`${icon('pause')} Paused: its workers help elsewhere and it uses no materials.`, 'paused'];
      case 'noWorkers':
        return [`${icon('sleep')} Not enough workers. Build cottages and keep people fed.`, 'bad'];
      case 'noNodes':
        if (def.needsAdjacent) return [`${icon('warning')} No ${NODES[def.needsAdjacent].plural} left next to it: it cannot work. Move it or demolish it.`, 'bad'];
        break;
      case 'noInput':
        return [`${icon('warning')} Missing input materials.`, 'bad'];
    }
    return [def.workers || def.sells ? `${icon('check')} Working at ${Math.round(b.eff * 100)}%` : `${icon('check')} Connected`, 'ok'];
  }

  /** Small print: nodes nearby and the haul to the depot. */
  private detailLines(b: Building) {
    const g = this.game;
    const def = BUILDINGS[b.type];
    let s = '';
    if (def.needsAdjacent && b.type !== 'hall')
      s += `<br><small>${NODES[def.needsAdjacent].name}s nearby: ${g.adjacentNodes(b.x, b.y, def.needsAdjacent)} / ${MAX_ADJACENT_NODES}</small>`;
    if (b.type === 'barracks')
      s += `<br><small>${icon('shield')} Island garrison: ${g.soldiers()} hoplites, strength ${+g.garrisonStrength().toFixed(1)}</small>`;
    if (def.workers && !def.depot && b.haul >= 0 && !b.paused) {
      const loss = Math.round(g.haulLoss(b) * 100);
      const way = TRANSPORT_TIERS[g.bonuses.transportTier].name.toLowerCase();
      s += `<br><small>${icon('cart')} ${b.haul} road tiles to a depot by ${way}${loss ? `: <b class="neg">-${loss}%</b>. A storehouse nearby helps.` : ''}</small>`;
    }
    return s;
  }
}
