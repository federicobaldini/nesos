// Info panel for the selected building: what it does, its live status, and pause, demolish, highlight and trade controls.
import { audio } from '../audio/audio';
import { BUILDINGS, MAX_ADJACENT_NODES, NODES, TRANSPORT_TIERS, type BuildingId } from '../game/defs';
import type { Game } from '../game/game';
import { isHandmade } from '../game/handwork';
import { hasCompanion, outputsOf } from '../game/town';
import type { Building } from '../game/types';
import { isFinished, isResting, isSacred } from '../game/wonder';
import { TRADED } from '../game/trade';
import { cottagesInReach, happinessOf, moodSources } from '../game/happiness';
import { feastHtml } from './feastBox';
import { crewTerms, ioRows, moodRow } from './buildMenu';
import { $, el, setHtml, tipRow } from './dom';
import { bareIcon, icon } from './icons';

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
    private openTrade: () => void,
    private openGods: () => void,
    private refresh: () => void,
  ) {
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  private onClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    const a = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    const b = this.sel.selected;
    if (a === 'close') this.sel.select(null);
    else if (a === 'trade') this.openTrade();
    else if (a === 'gods') this.openGods();
    else if (a === 'feast') {
      if (!this.game.feasts.hold()) audio.play('error');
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
    const rows = ioRows(def.consumes, outputsOf(this.game, b.type), def.sells);
    if (def.workers) rows.push(`<div class="tip-row"><span>${crewTerms(b.type).name}</span><span class="crew-n"></span></div>`);
    if (def.popCap) rows.push(tipRow('Houses', `${icon('people')} ${def.popCap}`));
    if (def.mood) rows.push(moodRow(def.mood));
    const pause = this.game.canPause(b) ? '<button class="btn" data-action="pause"></button>' : '';
    const fee = this.game.demolishTerms.fee;
    const demolish = b.type !== 'hall' ? `<button class="btn danger" data-action="demolish">Demolish${fee ? ` ${icon('gold')} ${fee}` : ''}</button>` : '';
    this.root.innerHTML = `<div class="info-head"><span class="big">${icon(b.type)}</span><b>${def.name}</b>
        <button class="x eye" data-action="highlight" title="Highlight all of this type">${icon('eye')}</button>
        <button class="x" data-action="close">${icon('close')}</button></div>
      <p class="desc">${def.desc}</p>${isHandmade(b.type) ? '<p class="desc hint">While it works, click it again to lend a hand.</p>' : ''}${rows.join('')}<div class="status"></div>
      <div class="info-actions">${pause}${demolish}</div>`;
    this.statusEl = this.root.querySelector('.status');
    if (def.sells) this.statusEl!.after(this.buildMarket());
    if (b.type === 'theater') this.statusEl!.insertAdjacentHTML('afterend', '<div class="market feast"></div>');
    if (b.type === 'sanctuary') this.statusEl!.insertAdjacentHTML('afterend', `<button class="btn" data-action="gods">${bareIcon('sanctuary')} Make offerings</button>`);
  }

  /** Harbor: what it ships now, and the way to the Trade window. */
  private buildMarket() {
    return el('div', 'market', `<div class="market-title">Trade</div><div class="trade-now"></div>
      <button class="btn" data-action="trade">${bareIcon('harbor')} Ports and orders</button>`);
  }

  /** Goods on sell and buy orders, as icons. */
  private tradeNow() {
    const t = this.game.trade;
    const list = (mode: string) => TRADED.filter((r) => t.orders[r].mode === mode).map((r) => icon(r)).join('');
    const sells = list('sell');
    const buys = list('buy');
    if (!sells && !buys) return '<span class="none">Nothing on order: choose goods to sell or buy.</span>';
    return (sells ? `<div>${icon('sell')} ${sells}</div>` : '') + (buys ? `<div>${icon('buy')} ${buys}</div>` : '');
  }

  update() {
    if (this.rendered !== this.sel.selected) this.render(this.sel.selected);
    this.root.querySelector('[data-action="highlight"]')?.classList.toggle('on', !!this.rendered && this.sel.highlight.has(this.rendered.type));
    const now = this.root.querySelector('.trade-now');
    if (now) setHtml(now, this.tradeNow());
    const feast = this.root.querySelector('.feast');
    if (feast) setHtml(feast, feastHtml(this.game));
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
    pause?.classList.toggle('hidden', isResting(b));
    this.root.querySelector('[data-action="demolish"]')?.classList.toggle('hidden', isSacred(b));
    const crew = this.root.querySelector('.crew-n');
    if (crew) setHtml(crew, `${icon(crewTerms(b.type).icon)} ${b.assigned} / ${def.workers}`);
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
    if (def.decor) {
      const n = cottagesInReach(g, b.type, b.x, b.y).length;
      return [`${icon('star')} ${n ? `Cheers ${n} cottage${n > 1 ? 's' : ''} nearby` : 'No cottage near enough to enjoy it'}. Two of a kind cheer a cottage no more than one.`, 'ok'];
    }
    if (isFinished(b)) return [`${icon('star')} Finished: the pride of the whole island.`, 'ok'];
    if (isResting(b)) return [`${icon('info')} Waiting for materials: the panel on the left says what the next phase needs.`, 'ok'];
    switch (b.status) {
      case 'noRoad':
        return [`${icon('noroad')} Not connected. Build a road (R) from here to the Agora.`, 'bad'];
      case 'paused':
        return [`${icon('pause')} Paused: its workers help elsewhere and it uses no materials.`, 'paused'];
      case 'noWorkers':
        return [`${icon('sleep')} Not enough ${crewTerms(b.type).name.toLowerCase()}. Build cottages and keep people fed.`, 'bad'];
      case 'noNodes':
        if (def.needsAdjacent) return [`${icon('warning')} No ${NODES[def.needsAdjacent].plural} left next to it: it cannot work. Move it or demolish it.`, 'bad'];
        break;
      case 'noInput':
        return [`${icon('warning')} Missing input materials.`, 'bad'];
      case 'fire':
        return [`${icon('warning')} On fire! The smiths are putting it out.`, 'bad'];
    }
    return [def.workers || def.sells ? `${icon('check')} Working at ${Math.round(b.eff * 100)}%` : `${icon('check')} Connected`, 'ok'];
  }

  /** A cottage's happiness, and what makes it. */
  private moodLines(b: Building) {
    const sources = moodSources(this.game, b.x, b.y);
    const list = sources.map((m) => `<br><small>${icon(m.type)} ${BUILDINGS[m.type].name} ${m.amount > 0 ? '+' : '−'}${Math.abs(m.amount)}%</small>`).join('');
    const cheer = this.game.cheer ? `<br><small>${icon('heart')} A wish come true +${this.game.cheer}%</small>` : '';
    const { mood, moodCap } = this.game.bonuses;
    const groves = mood ? `<br><small>${icon('cypresses')} Sacred Groves +${mood}%</small>` : '';
    const cap = moodCap < 100 ? `<br><small>${icon('warning')} Never above ${moodCap}% under a tyrant</small>` : '';
    const hint = sources.length ? '' : '<br><small>Ornaments and temples nearby make people happy, and happy homes draw settlers sooner.</small>';
    return `<br>${icon('heart')} Happiness <b>${Math.round(happinessOf(this.game, sources) * 100)}%</b>${list}${groves}${cheer}${cap}${hint}`;
  }

  /** Small print: nodes nearby and the haul to the depot. */
  private detailLines(b: Building) {
    const g = this.game;
    const def = BUILDINGS[b.type];
    let s = b.type === 'house' ? this.moodLines(b) : '';
    if (def.needsAdjacent && b.type !== 'hall')
      s += `<br><small>${NODES[def.needsAdjacent].name}s nearby: ${g.adjacentNodes(b.x, b.y, def.needsAdjacent)} / ${MAX_ADJACENT_NODES}</small>`;
    const company = g.bonuses.companionMult(b.type);
    if (company > 1) s += `<br><small>${icon('olivegrove')} ${hasCompanion(g, b) ? `A different crop beside it: +${Math.round((company - 1) * 100)}%` : 'Grows better beside an olive grove, an orchard or a vineyard.'}</small>`;
    if (def.workers && !def.depot && b.haul >= 0 && !b.paused) {
      const loss = Math.round(g.haulLoss(b) * 100);
      const way = TRANSPORT_TIERS[g.bonuses.transportTier].name.toLowerCase();
      s += `<br><small>${icon('cart')} ${b.haul} road tiles to a depot by ${way}${loss ? `: <b class="neg">-${loss}%</b>. A storehouse nearby helps.` : ''}</small>`;
    }
    return s;
  }
}
