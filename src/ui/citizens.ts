// Citizens: the population chip, its panel of who works where, and the bar of building types highlighted on the map.
import { audio } from '../audio/audio';
import { BUILDINGS, type BuildingDef, type BuildingId, type Tool } from '../game/defs';
import type { Game } from '../game/game';
import { CATEGORIES } from './buildMenu';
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

/** What is picked out on the map: building types, or the cottages' happiness. */
interface MapMarks {
  readonly highlight: Set<BuildingId>;
  readonly moodView: boolean;
  showMoods(on: boolean): void;
}

export class CitizensPanel {
  private highlight: Set<BuildingId>;
  private panel: Dropdown;
  private highlightEl = el('div', 'highlight-bar panel hidden');
  /** Last rendered state: the DOM is rebuilt only when it changes, so clicks are never lost. */
  private panelKey = '';
  private highlightKey = '';

  constructor(
    private game: Game,
    private marks: MapMarks,
    private refresh: () => void,
  ) {
    this.highlight = marks.highlight;
    const pop = $('pop');
    this.panel = new Dropdown(pop, el('div', 'panel citizens-panel hidden'), (r, w) => fitX(r.right - w, w), () => {
      this.panelKey = '';
      refresh();
    });
    document.body.appendChild(this.highlightEl);
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-moods]')) return marks.showMoods(!marks.moodView);
      const btn = target.closest<HTMLElement>('[data-hl]');
      if (!btn) return;
      const id = btn.dataset.hl as BuildingId | 'clear';
      if (id === 'clear') this.highlight.clear();
      else this.toggleHighlight(id);
    };
    this.panel.panel.addEventListener('click', onClick);
    this.highlightEl.addEventListener('click', onClick);
  }

  toggleHighlight(id: BuildingId) {
    if (this.marks.moodView) this.marks.showMoods(false);
    if (this.highlight.has(id)) this.highlight.delete(id);
    else this.highlight.add(id);
    audio.play('click');
    this.panelKey = '';
    this.refresh();
  }

  update() {
    const g = this.game;
    const hungry = g.fed < 0.99 && g.pop > 0;
    const now = hungry ? '<span class="pop-now bad">hungry!</span>' : `<span class="pop-now"><b>${g.workersFree}</b> idle</span>`;
    setHtml($('pop'), `<span class="ic">${icon('people')}</span><span class="pop-all"><b>${Math.floor(g.pop)}</b> / ${g.popCap()}</span>${now}`);
    if (this.panel.isOpen) this.renderPanel();
    this.renderHighlightBar();
    this.panel.place();
  }

  /** Rows of the types standing on the island, out of those of a build menu's tab. */
  private typeRows(items: Tool[]): TypeRow[] {
    const g = this.game;
    const built = items.filter((id): id is BuildingId => id !== 'road' && id !== 'demolish' && g.count(id) > 0);
    return built.map((id) => {
      const def = BUILDINGS[id];
      const list = g.buildings.filter((b) => b.type === id);
      const staff = list.reduce((n, b) => n + b.assigned, 0);
      const trouble = list.filter((b) => b.status !== 'ok').length;
      return { id, def, n: list.length, staff, cap: def.workers * list.length, trouble };
    });
  }

  private renderPanel() {
    const g = this.game;
    const groups = CATEGORIES.map((c) => ({ name: c.name, rows: this.typeRows(c.items) })).filter((c) => c.rows.length);
    const rows = groups.flatMap((c) => c.rows);
    const hl = this.highlight;
    const key = JSON.stringify([Math.floor(g.pop), Math.round(g.happiness.value * 100), g.popCap(), g.workersFree, rows, [...hl], this.marks.moodView]);
    if (key === this.panelKey) return;
    this.panelKey = key;
    const working = rows.reduce((n, r) => n + r.staff, 0);
    this.panel.panel.innerHTML = `<div class="cit-sum">
        <div><b>${Math.floor(g.pop)}</b><small>citizens</small></div>
        <div><b>${working}</b><small>working</small></div>
        <div class="${g.workersFree ? 'idle' : ''}"><b>${g.workersFree}</b><small>idle</small></div>
        <div><b>${g.popCap()}</b><small>homes</small></div>
      </div>
      ${g.fed < 0.99 && g.pop > 0 ? `<div class="cit-hungry">${icon('warning')} Not enough food: people work at half speed and stop arriving.</div>` : ''}
      ${g.workersFree === 0 && rows.some((r) => r.staff < r.cap) ? `<div class="cit-hint">Every citizen has a job. Build cottages for more workers, or pause a building to free its crew.</div>` : ''}
      ${this.moodHtml()}
      <div class="cit-head"><span>Buildings</span><span>Workers</span><span>Stopped</span></div>
      ${groups.map((c) => `<div class="goods-group">${c.name}</div>${c.rows.map((r) => this.rowHtml(r)).join('')}`).join('')}
      ${hl.size ? `<button class="btn cit-clear" data-hl="clear">Clear highlights</button>` : ''}`;
  }

  /** The average happiness, which opens the happiness view of the map. */
  private moodHtml() {
    const { value, growthMult } = this.game.happiness;
    const happy = Math.round(value * 100);
    const effect = happy ? `Settlers arrive ${Math.round((growthMult - 1) * 100)}% faster` : 'Put ornaments and temples near the cottages to draw settlers sooner';
    const on = this.marks.moodView;
    return `<button class="cit-mood ${on ? 'on' : ''}" data-moods title="${on ? 'Hide' : 'Show'} each cottage's happiness on the map (H)">
        ${icon('heart')}<span><b>Happiness ${happy}%</b><small>${effect}</small></span><span class="cit-map">${icon('eye')} ${on ? 'Hide' : 'Show on map'}</span>
      </button>`;
  }

  private rowHtml(r: TypeRow) {
    const on = this.highlight.has(r.id) ? 'on' : '';
    const homes = r.def.popCap ? `${icon('people')} ${(r.def.popCap + this.game.bonuses.housingBonus) * r.n}` : '';
    const staff = r.cap ? `${r.staff}<small>/${r.cap}</small>` : homes;
    return `<button class="cit-row ${on}" data-hl="${r.id}" title="${on ? 'Stop highlighting' : 'Highlight on the map'}">
        <span class="g-ic">${icon(r.id)}</span>
        <span class="cit-name">${r.def.name}</span>
        <span class="cit-count">${r.n}</span>
        <span class="cit-staff ${r.staff < r.cap ? 'short' : ''}">${staff}</span>
        <span class="cit-warn">${r.trouble ? `<span>${icon('warning')}${r.trouble}</span>` : ''}</span>
        <span class="cit-eye">${icon('eye')}</span>
      </button>`;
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
