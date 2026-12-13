// Stage panel: the island's current stage, progress toward the next one or the Great Temple, and the Technologies button.
import { BUILDINGS, RESOURCES, STAGES, TECHS, TECHS_TO_FIND, type Cost, type ResourceId } from '../game/defs';
import type { Game } from '../game/game';
import { costEntries } from '../game/types';
import { $, el, fmt, setText } from './dom';
import { icon, type IconId } from './icons';
import { goalKey, stageGoal } from './stageGoal';

const STAGE_ICONS: IconId[] = ['tent', 'house', 'megaron', 'storehouse', 'stoa', 'lighthouse', 'hall'];

interface ReqRow {
  r: ResourceId;
  need: number;
  val: HTMLElement;
  bar: HTMLElement;
  row: HTMLElement;
  hint: HTMLElement;
}

export class StagePanel {
  private root = $('stage-panel');
  private rows: ReqRow[] = [];
  /** What the goal costs, the button that pays for it, and the bar of the work under way. */
  private price: Cost | null = null;
  private buyBtn: HTMLButtonElement | null = null;
  private workBar: HTMLElement | null = null;
  private techBtn!: HTMLButtonElement;
  /** The goal the panel was drawn for. */
  private renderedKey = '';
  private collapsed = false;

  constructor(
    private game: Game,
    openTech: () => void,
    refresh: () => void,
  ) {
    this.root.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
      if (a === 'stage') this.game.upgradeStage();
      else if (a === 'wonder') this.game.wonder.begin();
      else if (a === 'tech') openTech();
      else if (a === 'collapse') {
        this.collapsed = !this.collapsed;
        this.root.classList.toggle('collapsed', this.collapsed);
      }
      refresh();
    });
  }

  private render() {
    const g = this.game;
    const st = STAGES[g.stage];
    const { title, note, price, working } = stageGoal(g);
    this.renderedKey = goalKey(g);
    const dots = STAGES.map((_, i) => `<span class="dot ${i <= g.stage ? 'on' : ''}"></span>`).join('');
    const bar = working ? '<div class="track work"><div class="fill"></div></div><div class="req-hint work-note"></div>' : '';
    const button = price ? `<button class="btn primary" data-action="${price.action}">${price.label}</button>` : '';
    const goal = `<div class="req-title">${title}</div><div class="reqs"></div>${bar}<div class="unlocks">${note}</div>${button}`;
    this.root.innerHTML = `<div class="stage-title"><span class="emblem">${icon(STAGE_ICONS[g.stage])}</span>
        <div><div class="name">${st.name}</div><div class="lv">Stage ${g.stage + 1} of ${STAGES.length}</div></div>
        <button class="x collapse" data-action="collapse" title="Collapse">▾</button></div>
      <div class="dots">${dots}</div><div class="stage-body">${goal}
      <button class="btn" data-action="tech">${icon('scroll')} Technologies <span class="price tech-count"></span></button></div>`;
    this.root.classList.toggle('collapsed', this.collapsed);
    const reqs = this.root.querySelector('.reqs')!;
    this.price = price?.cost ?? null;
    this.rows = costEntries(price?.cost ?? {}).map(([r, need]) => this.buildReq(reqs, r, need));
    this.buyBtn = this.root.querySelector('[data-action="stage"], [data-action="wonder"]');
    this.workBar = this.root.querySelector('.work .fill');
    this.techBtn = this.root.querySelector('[data-action="tech"]')!;
  }

  /** A progress row for one resource the next stage needs. */
  private buildReq(parent: Element, r: ResourceId, need: number): ReqRow {
    const row = el('div', 'req');
    const val = el('span', 'v');
    const head = el('div', 'req-head');
    head.append(el('span', '', `${icon(r)} ${RESOURCES[r].name}`), val);
    const track = el('div', 'track');
    const bar = el('div', 'fill');
    track.appendChild(bar);
    const hint = el('div', 'req-hint hidden', 'Earn drachmae by building a Harbor on the coast and choosing goods to sell in the Trade window.');
    row.append(head, track, hint);
    parent.appendChild(row);
    return { r, need, val, bar, row, hint };
  }

  update() {
    const g = this.game;
    if (this.renderedKey !== goalKey(g)) this.render();
    for (const row of this.rows) {
      const have = Math.min(g.res[row.r], row.need);
      setText(row.val, `${fmt(have)} / ${fmt(row.need)}`);
      row.bar.style.width = `${(have / row.need) * 100}%`;
      row.row.classList.toggle('done', g.res[row.r] >= row.need);
      if (row.r === 'gold') row.hint.classList.toggle('hidden', g.count('harbor') > 0 || g.res.gold >= row.need);
    }
    if (this.buyBtn) this.buyBtn.disabled = !this.price || !g.canAfford(this.price);
    if (this.workBar) this.updateWork(this.workBar);
    this.updateTechCount();
  }

  private updateWork(bar: HTMLElement) {
    const { building, progress } = this.game.wonder;
    bar.style.width = `${Math.floor(progress * 100)}%`;
    const idle = building && building.status !== 'ok';
    setText(this.root.querySelector('.work-note')!, idle ? 'The site needs a road to the Agora and builders to go on.' : `${building?.assigned ?? 0} of ${BUILDINGS.greatTemple.workers} builders at work: ${Math.floor(progress * 100)}%`);
  }

  /** Only touch the DOM when it changes, so clicks on the button are never lost. */
  private updateTechCount() {
    const g = this.game;
    const ready = TECHS.filter((t) => g.techState(t.id) === 'available' && g.canAfford(t.cost)).length;
    const count = this.techBtn.querySelector<HTMLElement>('.tech-count')!;
    const label = ready ? `${ready} ready` : `${g.techs.size}/${TECHS_TO_FIND}`;
    if (count.textContent !== label) count.textContent = label;
    this.techBtn.classList.toggle('glow', ready > 0);
  }
}
