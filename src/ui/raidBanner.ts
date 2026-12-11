// Raid banner: a strip under the top bar while raiders sail in or are ashore, with the numbers on each side.
import type { Game } from '../game/game';
import { el, setHtml } from './dom';
import { icon } from './icons';

export class RaidBanner {
  private root = el('div', 'raid-banner hidden');

  constructor(private game: Game) {
    document.body.appendChild(this.root);
  }

  update() {
    const raids = this.game.raids;
    const html = raids.landingIn
      ? `${icon('warning')}<span>Raiders from ${raids.rival.name} sighted! They land in <b>${Math.ceil(raids.landingIn)}s</b></span>`
      : raids.ashore
        ? `${icon('shield')}<span>Raid! <b>${raids.raiders}</b> raiders · <b>${raids.hoplites}</b> hoplites · they leave in <b>${Math.ceil(raids.timeLeft)}s</b></span>`
        : '';
    this.root.classList.toggle('hidden', !html);
    document.body.classList.toggle('raid-on', !!html);
    if (html) setHtml(this.root, html);
  }
}
