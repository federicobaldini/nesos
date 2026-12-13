// Request card under the stage panel: what a port or the citizens ask for, the reward, the time left, and the button to deliver.
import { audio } from '../audio/audio';
import { PARTNERS, REQUEST, RESOURCES } from '../game/defs';
import type { Game } from '../game/game';
import type { Request } from '../game/requests';
import { $, clock, fmt, setHtml } from './dom';
import { icon } from './icons';

export class RequestCard {
  private root = $('request');

  constructor(
    private game: Game,
    private refresh: () => void,
  ) {
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  private onClick(e: MouseEvent) {
    const action = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'deliver') audio.play(this.game.requests.deliver() ? 'coin' : 'error');
    else if (action === 'close') this.game.requests.decline();
    this.refresh();
  }

  update() {
    const r = this.game.requests.open;
    this.root.classList.toggle('hidden', !r);
    if (r) setHtml(this.root, this.html(r));
  }

  private html(r: Request) {
    const good = RESOURCES[r.res].name.toLowerCase();
    const citizens = r.from === 'citizens';
    const who = r.from === 'citizens' ? 'Your citizens' : PARTNERS[r.from].name;
    const have = Math.min(this.game.res[r.res], r.amount);
    const ready = have >= r.amount;
    const reward = `${icon('gold')} ${fmt(r.gold)}${citizens ? ` · ${icon('heart')} +${REQUEST.cheer.happiness}% for ${REQUEST.cheer.lasts / 60} min` : ''}`;
    return `<div class="tut-head"><span class="tut-count">Request · ${clock(r.left)}</span>
        <button class="x" data-action="close" title="No, thank you">${icon('close')}</button></div>
      <div class="tut-title"><span class="tut-ic">${icon(r.res)}</span>${r.amount} ${good}</div>
      <p class="tut-text">${who} would like ${r.amount} ${good}${r.why ? ` ${r.why}` : ''}. Reward: <b>${reward}</b></p>
      <div class="track"><div class="fill" style="width:${Math.floor((have / r.amount) * 100)}%"></div></div>
      <button class="btn${ready ? ' primary' : ''}" data-action="deliver"${ready ? '' : ' disabled'}>Deliver ${fmt(have)} / ${fmt(r.amount)}</button>`;
  }
}
