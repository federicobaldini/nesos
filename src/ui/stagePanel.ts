// Stage panel: the island's current stage, progress toward the next one, and the Technologies button.
import { RESOURCES, STAGES, TECHS, type ResourceId } from '../game/defs';
import type { Game } from '../game/game';
import { costEntries } from '../game/types';
import { $, el, fmt, setText } from './dom';
import { icon, type IconId } from './icons';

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
  private stageBtn: HTMLButtonElement | null = null;
  private techBtn!: HTMLButtonElement;
  /** Stage and stage cost the panel was drawn for. */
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
    const next = STAGES[g.stage + 1];
    const cost = g.stageCost();
    this.renderedKey = `${g.stage}:${JSON.stringify(cost)}`;
    const dots = STAGES.map((_, i) => `<span class="dot ${i <= g.stage ? 'on' : ''}"></span>`).join('');
    const goal =
      cost && next
        ? `<div class="req-title">Grow into a <b>${next.name}</b></div><div class="reqs"></div>
        <div class="unlocks">${icon('star')} Unlocks: ${next.unlocks}</div>
        <button class="btn primary" data-action="stage">Expand the island</button>`
        : `<div class="unlocks">${icon('star')} Your island is complete. This is the end of the demo, but you can keep building!</div>`;
    this.root.innerHTML = `<div class="stage-title"><span class="emblem">${icon(STAGE_ICONS[g.stage])}</span>
        <div><div class="name">${st.name}</div><div class="lv">Stage ${g.stage + 1} of ${STAGES.length}</div></div>
        <button class="x collapse" data-action="collapse" title="Collapse">▾</button></div>
      <div class="dots">${dots}</div><div class="stage-body">${goal}
      <button class="btn" data-action="tech">${icon('scroll')} Technologies <span class="price tech-count"></span></button></div>`;
    this.root.classList.toggle('collapsed', this.collapsed);
    const reqs = this.root.querySelector('.reqs');
    this.rows = cost && reqs ? costEntries(cost).map(([r, need]) => this.buildReq(reqs, r, need)) : [];
    this.stageBtn = this.root.querySelector('[data-action="stage"]');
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
    if (this.renderedKey !== `${g.stage}:${JSON.stringify(g.stageCost())}`) this.render();
    for (const row of this.rows) {
      const have = Math.min(g.res[row.r], row.need);
      setText(row.val, `${fmt(have)} / ${fmt(row.need)}`);
      row.bar.style.width = `${(have / row.need) * 100}%`;
      row.row.classList.toggle('done', g.res[row.r] >= row.need);
      if (row.r === 'gold') row.hint.classList.toggle('hidden', g.count('harbor') > 0 || g.res.gold >= row.need);
    }
    const sc = g.stageCost();
    if (this.stageBtn) this.stageBtn.disabled = !sc || !g.canAfford(sc);
    this.updateTechCount();
  }

  /** Only touch the DOM when it changes, so clicks on the button are never lost. */
  private updateTechCount() {
    const g = this.game;
    const ready = TECHS.filter((t) => g.techState(t.id) === 'available' && g.canAfford(t.cost)).length;
    const count = this.techBtn.querySelector<HTMLElement>('.tech-count')!;
    const label = ready ? `${ready} ready` : `${g.techs.size}/${TECHS.length}`;
    if (count.textContent !== label) count.textContent = label;
    this.techBtn.classList.toggle('glow', ready > 0);
  }
}
