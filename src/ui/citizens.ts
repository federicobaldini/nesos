// Citizens: the population chip, its panel of who works where, and the bar of building types highlighted on the map.
import { audio } from '../audio/audio';
import { BUILDINGS, BUILD_ORDER, type BuildingDef, type BuildingId } from '../game/defs';
import type { Game } from '../game/game';
import { $, Dropdown, el, fitX, setHtml } from './dom';
import { icon } from './icons';

/** One building type in the citizens panel. */
interface TypeRow {
  id: BuildingId;
  def: BuildingDef;
  n: number;
  staff: number;
  cap: number;
  /** Buildings of this type that are not working. */
  trouble: number;
}

export class CitizensPanel {
  private panel: Dropdown;
  private highlightEl = el('div', 'highlight-bar panel hidden');
  /** Last rendered state: the DOM is rebuilt only when it changes, so clicks are never lost. */
  private panelKey = '';
  private highlightKey = '';

  constructor(
    private game: Game,
    /** Building types picked out on the map (shared with the renderer). */
    private highlight: Set<BuildingId>,
    private refresh: () => void,
  ) {
    const pop = $('pop');
    this.panel = new Dropdown(pop, el('div', 'panel citizens-panel hidden'), (r, w) => fitX(r.right - w, w), () => {
      this.panelKey = '';
      refresh();
    });
    document.body.appendChild(this.highlightEl);
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-hl]');
      if (!btn) return;
      const id = btn.dataset.hl as BuildingId | 'clear';
      if (id === 'clear') this.highlight.clear();
      else this.toggleHighlight(id);
    };
    this.panel.panel.addEventListener('click', onClick);
    this.highlightEl.addEventListener('click', onClick);
  }

  toggleHighlight(id: BuildingId) {
    if (this.highlight.has(id)) this.highlight.delete(id);
    else this.highlight.add(id);
    audio.play('click');
    this.panelKey = '';
    this.refresh();
  }

  update() {
    const g = this.game;
    const hungry = g.fed < 0.99 && g.pop > 0;
    setHtml($('pop'), `<span class="ic">${icon('people')}</span><span class="nums"><span class="amt">${Math.floor(g.pop)}/${g.popCap()}</span><span class="rate ${hungry ? 'neg' : ''}">${hungry ? 'hungry!' : `${g.workersFree} idle`}</span></span>`);
    if (this.panel.isOpen) this.renderPanel();
    this.renderHighlightBar();
    this.panel.place();
  }

  private typeRows(): TypeRow[] {
    const g = this.game;
    return BUILD_ORDER.filter((id) => g.count(id) > 0).map((id) => {
      const def = BUILDINGS[id];
      const list = g.buildings.filter((b) => b.type === id);
      const staff = list.reduce((n, b) => n + b.assigned, 0);
      const trouble = list.filter((b) => b.status !== 'ok').length;
      return { id, def, n: list.length, staff, cap: def.workers * list.length, trouble };
    });
  }

  private renderPanel() {
    const g = this.game;
    const rows = this.typeRows();
    const hl = this.highlight;
    const happy = Math.round(g.happiness.value * 100);
    const key = JSON.stringify([Math.floor(g.pop), happy, g.popCap(), g.workersFree, rows, [...hl]]);
    if (key === this.panelKey) return;
    this.panelKey = key;
    const working = rows.reduce((n, r) => n + r.staff, 0);
    const jobs = rows.filter((r) => r.cap > 0);
    const other = rows.filter((r) => r.cap === 0);
    const row = (r: TypeRow) => this.rowHtml(r);
    this.panel.panel.innerHTML = `<div class="cit-sum">
        <div><b>${Math.floor(g.pop)}</b><small>citizens</small></div>
        <div><b>${working}</b><small>working</small></div>
        <div class="${g.workersFree ? 'idle' : ''}"><b>${g.workersFree}</b><small>idle</small></div>
        <div><b>${g.popCap()}</b><small>homes for</small></div>
      </div>
      ${g.fed < 0.99 && g.pop > 0 ? `<div class="cit-hungry">${icon('warning')} Not enough food: people work at half speed and stop arriving.</div>` : ''}
      ${g.workersFree === 0 && rows.some((r) => r.staff < r.cap) ? `<div class="cit-hint">Every citizen has a job. Build cottages for more workers, or pause a building to free its crew.</div>` : ''}
      <div class="cit-hint">${icon('heart')} Happiness <b>${happy}%</b>: ${happy ? `settlers arrive ${Math.round((g.happiness.growthMult - 1) * 100)}% faster.` : 'put ornaments and temples near the cottages to draw settlers sooner.'}</div>
      <div class="goods-group">Jobs</div>${jobs.map(row).join('')}
      ${other.length ? `<div class="goods-group">Other buildings</div>${other.map(row).join('')}` : ''}
      ${hl.size ? `<button class="btn cit-clear" data-hl="clear">Clear highlights</button>` : ''}`;
  }

  private rowHtml(r: TypeRow) {
    const on = this.highlight.has(r.id) ? 'on' : '';
    const staff = r.cap
      ? `${icon('worker')} ${r.staff}/${r.cap}`
      : r.def.popCap
        ? `${icon('people')} ${(r.def.popCap + this.game.bonuses.housingBonus) * r.n}`
        : '';
    return `<div class="cit-row ${on}">
        <span class="g-ic">${icon(r.id)}</span>
        <span class="cit-name">${r.def.name}${r.n > 1 ? ` <small>× ${r.n}</small>` : ''}</span>
        <span class="cit-staff">${staff}</span>
        <span class="cit-warn">${r.trouble ? `<span title="${r.trouble} not working">${icon('warning')}${r.trouble}</span>` : ''}</span>
        <button class="g-pin cit-eye ${on}" data-hl="${r.id}" title="Highlight on the map">${icon('eye')}</button>
      </div>`;
  }

  private renderHighlightBar() {
    const hl = [...this.highlight];
    const key = hl.join();
    if (key === this.highlightKey) return;
    this.highlightKey = key;
    this.highlightEl.classList.toggle('hidden', !hl.length);
    const tags = hl.map((id) => `<button class="hl-tag" data-hl="${id}" title="Stop highlighting">${icon(id)}${BUILDINGS[id].name}${icon('close', 'x')}</button>`);
    this.highlightEl.innerHTML = `<span>Highlighted</span>${tags.join('')}<button class="hl-tag clear" data-hl="clear">${icon('close')} Clear</button>`;
  }
}
