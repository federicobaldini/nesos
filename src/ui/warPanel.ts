// War panel: the player's hoplites, how to get more, and every rival island with a button to plan an attack on it.
import { BUILDINGS, STAGES } from '../game/defs';
import type { Game } from '../game/game';
import type { Rival } from '../game/rivals';
import { $, setHtml } from './dom';
import { icon } from './icons';
import { armyHint, expeditionLine, restLine } from './rivalPanel';

export class WarPanel {
  private root = $('war-panel');
  private open = false;

  constructor(
    private game: Game,
    /** Opens the attack panel of a rival island and shows it on the map. */
    private onPick: (r: Rival) => void,
  ) {
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  get isOpen() {
    return this.open;
  }

  show(open: boolean) {
    this.open = open;
    this.root.classList.toggle('hidden', !open);
    if (open) this.update();
  }

  private onClick(e: MouseEvent) {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (target?.dataset.action === 'close') this.show(false);
    else if (target?.dataset.action === 'rival') {
      this.show(false);
      this.onPick(this.game.rivals.list[+target.dataset.rival!]);
    }
  }

  update() {
    if (!this.open) return;
    const g = this.game;
    const onDuty = g.hoplites().count;
    const { abroad, resting } = g.expeditions;
    const per = BUILDINGS.barracks.workers;
    const army = `${icon('shield')} <b>${onDuty}</b> hoplites on duty${abroad ? ` · <b>${abroad}</b> away` : ''}${resting ? ` · <b>${resting}</b> resting` : ''}`;
    const more = `Each Barracks trains up to ${per} hoplites from your idle citizens and feeds them bread: build more Barracks for a bigger army.`;
    const status = [g.expeditions.current ? expeditionLine(g) : '', restLine(g)].filter(Boolean);
    const campaign = status.map((line) => `<p class="status">${icon('info')} ${line}</p>`).join('');
    const rows = g.rivals.list.map((r) => this.row(r)).join('');
    setHtml(
      this.root,
      `<div class="info-head"><span class="big">${icon('shield')}</span><b>War</b>
        <button class="x" data-action="close">${icon('close')}</button></div>
      <p class="army">${army}</p><p class="hint">${armyHint(g, more)}</p>${campaign}
      <div class="market-title">Rival islands</div><div class="rivals">${rows}</div>`,
    );
  }

  private row(r: Rival) {
    if (r.annexed) return `<div class="rival-row annexed"><b>${r.name}</b><span>Annexed: part of your island</span></div>`;
    const where = r.bordering ? 'shares a border with you' : 'across the sea';
    return `<button class="rival-row" data-action="rival" data-rival="${r.index}" style="--flag:${r.color}">
      <b>${r.name}</b><span>${STAGES[r.stage].name}, ${where} · ${icon('shield')} ${Math.round(r.garrison)} defenders</span></button>`;
  }
}
