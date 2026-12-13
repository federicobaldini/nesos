// Banner: a strip under the top bar while raiders sail in or are ashore, with the numbers on each side; while the player's army is away, tribute is paid or a feast goes on.
import { ATTACK_KINDS } from '../game/defs';
import type { Game } from '../game/game';
import { clock, el, setHtml } from './dom';
import { icon } from './icons';
import { expeditionLine } from './rivalPanel';

export class RaidBanner {
  private root = el('div', 'raid-banner hidden');

  constructor(private game: Game) {
    document.body.appendChild(this.root);
  }

  update() {
    const raids = this.game.raids;
    // in Solo there is no rival to name, nor anything to announce
    const name = raids.rival?.name;
    const what = ATTACK_KINDS[raids.kind].name;
    const tribute = this.game.tribute.current;
    const html = raids.landingIn
      ? raids.byLand
        ? `${icon('warning')}<span>${what}: an army from ${name} marches on the border! It crosses in <b>${Math.ceil(raids.landingIn)}s</b></span>`
        : `${icon('warning')}<span>${what}: raiders from ${name} sighted! They land in <b>${Math.ceil(raids.landingIn)}s</b></span>`
      : raids.ashore
        ? `${icon('shield')}<span>${what}! <b>${raids.raiders}</b> enemies · <b>${raids.hoplites}</b> hoplites · they leave in <b>${Math.ceil(raids.timeLeft)}s</b></span>`
        : this.game.expeditions.current
          ? `${icon('shield')}<span>${expeditionLine(this.game)}</span>`
          : tribute
            ? `${icon('gold')}<span>Paying tribute to <b>${this.game.rivals.list[tribute.rival].name}</b> · ${Math.ceil(tribute.left / 60)} min left</span>`
            : this.game.feasts.on
              ? `${icon('wine')}<span>Feast! All buildings produce more · <b>${clock(this.game.feasts.left)}</b></span>`
              : '';
    this.root.classList.toggle('hidden', !html);
    this.root.classList.toggle('ours', !raids.landingIn && !raids.ashore && (!!this.game.expeditions.current || this.game.feasts.on));
    document.body.classList.toggle('raid-on', !!html);
    if (html) setHtml(this.root, html);
  }
}
