// Rival panel: a rival island's stage, defenders and border, and the controls to send hoplites against it.
import { audio } from '../audio/audio';
import { ATTACK_KINDS, BUILDINGS, EXPEDITION, STAGES, type AttackKind } from '../game/defs';
import type { Game } from '../game/game';
import type { Rival } from '../game/rivals';
import { $, setHtml } from './dom';
import { icon } from './icons';

const KINDS = Object.keys(ATTACK_KINDS) as AttackKind[];

export class RivalPanel {
  private root = $('rival-panel');
  private rival: Rival | null = null;
  private kind: AttackKind = 'raid';
  private count = 1;

  constructor(private game: Game) {
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name !== 'soldiers') return;
      this.count = +input.value;
      this.update();
    });
  }

  get isOpen() {
    return !!this.rival;
  }

  show(r: Rival | null) {
    this.rival = r;
    this.root.classList.toggle('hidden', !r);
    if (r) this.render(r);
  }

  private onClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    const a = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    const kind = target.closest<HTMLElement>('[data-kind]')?.dataset.kind as AttackKind | undefined;
    const r = this.rival;
    if (a === 'close') this.show(null);
    else if (kind) {
      this.kind = kind;
      audio.play('click');
      this.update();
    } else if (a === 'send' && r) {
      // a sent expedition sounds its own horn, through the game's raid event
      if (!this.game.expeditions.send(r, this.kind, this.count)) audio.play('error');
      this.update();
    }
  }

  private render(r: Rival) {
    const kinds = KINDS.map((k) => `<button type="button" role="radio" data-kind="${k}">${ATTACK_KINDS[k].name}</button>`).join('');
    this.root.innerHTML = `<div class="info-head"><span class="big">${icon('shield')}</span><b>${r.name}</b>
        <button class="x" data-action="close">${icon('close')}</button></div>
      <p class="desc"></p><div class="status"></div>
      <div class="attack">
        <div class="market-title">Send an attack</div>
        <div class="segmented kinds" role="radiogroup" aria-label="Attack">${kinds}</div>
        <p class="hint kind-desc"></p>
        <label class="row soldiers"><span>${icon('shield')} Hoplites</span><input name="soldiers" type="range" min="1" step="1" /><b class="n"></b></label>
        <p class="hint more"></p>
        <p class="hint route"></p>
        <button class="btn send" data-action="send"></button>
        <div class="req-hint"></div>
      </div>`;
    this.update();
  }

  update() {
    const r = this.rival;
    if (!r) return;
    if (r.annexed) {
      this.show(null);
      return;
    }
    const g = this.game;
    const q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
    const where = r.bordering ? 'Its land meets yours at the wall.' : 'It lies across the sea.';
    setHtml(q('.desc'), `Rival ${STAGES[r.stage].name}. ${where}`);
    const lines = [`${icon('people')} ${Math.floor(r.town.pop)} citizens · ${icon('house')} ${r.buildings().length} buildings`, `${icon('shield')} ${Math.round(r.garrison)} defenders ready`];
    if (g.tribute.current?.rival === r.index) lines.push(`${icon('warning')} You pay it tribute: win an attack against it to stop`);
    if (g.expeditions.current) lines.push(`${icon('info')} ${expeditionLine(g)}`);
    if (g.expeditions.rest) lines.push(`${icon('info')} ${restLine(g)}`);
    setHtml(q('.status'), lines.join('<br>'));
    q('.status').className = `status ${g.tribute.current?.rival === r.index ? 'bad' : ''}`;

    this.root.querySelectorAll<HTMLElement>('[data-kind]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.kind === this.kind)));
    setHtml(q('.kind-desc'), ATTACK_KINDS[this.kind].desc + (this.kind === 'conquest' ? ' Defenders fight harder for their agora.' : ''));
    const available = g.hoplites().count;
    const slider = q<HTMLInputElement>('input[name="soldiers"]');
    slider.max = String(Math.max(1, available));
    this.count = Math.max(1, Math.min(this.count, available || 1));
    slider.value = String(this.count);
    slider.disabled = available < 1;
    setHtml(q('.soldiers .n'), `${available ? this.count : 0} / ${available}`);
    setHtml(q('.more'), armyHint(g, `Each Barracks holds ${BUILDINGS.barracks.workers} hoplites: build more for a bigger army.`));
    const way = g.expeditions.route(r);
    setHtml(q('.route'), `${way.byLand ? 'Overland, across the wall' : 'By sea, from your harbor'} · about ${Math.round(way.travel)}s each way`);
    const err = g.expeditions.sendError(r);
    const send = q<HTMLButtonElement>('.send');
    send.disabled = !!err;
    setHtml(send, `Send ${available ? this.count : 0} hoplites`);
    setHtml(q('.req-hint'), err ?? '');
  }
}

/**
 * Why the army is smaller than the barracks' places, if it is: staffing gives every building one worker
 * before filling any, so without idle citizens each Barracks holds a single hoplite.
 */
export function armyHint(game: Game, otherwise: string) {
  const g = game.hoplites();
  const empty = g.places - g.count - game.expeditions.away;
  if (empty <= 0) return otherwise;
  return `${icon('warning')} ${empty} of ${g.places} places in your Barracks stand empty: no idle citizens to train. Build cottages, or pause other buildings to free their workers.`;
}

/** Hoplites resting after an expedition, in a line, or '' if none are. */
export function restLine(game: Game) {
  const rest = game.expeditions.rest;
  return rest ? `${rest.men} hoplites resting after the expedition: ready in ${Math.ceil(rest.left)}s` : '';
}

/** What the expedition under way is doing, in a line. */
export function expeditionLine(game: Game) {
  const ex = game.expeditions;
  const e = ex.current!;
  const to = ex.rival!.name;
  const left = Math.ceil(ex.timeLeft);
  const n = Math.ceil(e.soldiers);
  if (e.phase === 'outbound') return `${n} hoplites on the way to ${to}: ${left}s`;
  if (e.phase === 'homebound') return `${n} hoplites on the way home from ${to}: ${left}s`;
  const siege = e.siege;
  const foes = `${Math.ceil(e.defenders)} defenders`;
  if (!siege) return `${n} hoplites ashore on ${to}`;
  if (siege.withdrawing) return `${n} hoplites falling back to the ships at ${to}, ${foes} on their heels`;
  if (e.kind === 'conquest') return `${n} hoplites storming ${to} against ${foes}: agora held ${Math.floor(siege.hold)}/${EXPEDITION.holdTime}s, ${left}s left`;
  const verb = e.kind === 'destroy' ? 'burned' : 'plundered';
  return `${n} hoplites in ${to} against ${foes}: ${siege.done.length}/${siege.goalCount} buildings ${verb}, ${left}s left`;
}
