// Sanctuary modal: a row of boons for each god, granted for offerings, each one needing the one before.
import { audio } from '../audio/audio';
import { BOON, BOONS, GODS, STAGES, type BoonDef, type GodId } from '../game/defs';
import type { Game } from '../game/game';
import { setHtml } from './dom';
import { icon, type IconId } from './icons';
import { addScrollCue } from './scrollCue';
import { costHtml } from './tech';

const NODE_W = 210;
const NODE_H = 156;
const GAP_X = 34;
const GAP_Y = 16;
const LABEL_W = 150;

const GOD_ICONS: Record<GodId, IconId> = {
  poseidon: 'trident',
  dionysus: 'mask',
  hermes: 'obol',
  athena: 'wisdom',
  hephaestus: 'anvil',
  pandora: 'jar',
};

const pos = (b: BoonDef) => ({ x: LABEL_W + b.tier * (NODE_W + GAP_X), y: GODS.findIndex((g) => g.id === b.god) * (NODE_H + GAP_Y) });

function layout(tree: HTMLElement) {
  const tiers = Math.max(...BOONS.map((b) => b.tier)) + 1;
  tree.style.width = `${LABEL_W + tiers * NODE_W + (tiers - 1) * GAP_X}px`;
  tree.style.height = `${GODS.length * (NODE_H + GAP_Y) - GAP_Y}px`;
  GODS.forEach((g, i) => {
    tree.insertAdjacentHTML(
      'beforeend',
      `<div class="branch god" style="top:${i * (NODE_H + GAP_Y)}px;height:${NODE_H}px">${icon(GOD_ICONS[g.id])}<div>${g.name}<small>${g.title}</small></div></div>`,
    );
  });
  const lines = BOONS.flatMap((b) => {
    const before = BOONS.find((o) => o.god === b.god && o.tier === b.tier - 1);
    if (!before) return [];
    const a = pos(before);
    const c = pos(b);
    const y = a.y + NODE_H / 2;
    return [`<path data-from="${before.id}" d="M${a.x + NODE_W} ${y}H${c.x}"/>`];
  });
  tree.insertAdjacentHTML('beforeend', `<svg class="links" width="100%" height="100%">${lines.join('')}</svg>`);
}

export function setupBoons(game: Game) {
  const modal = document.getElementById('boons')!;
  const tree = modal.querySelector<HTMLElement>('.tree')!;
  const sub = modal.querySelector<HTMLElement>('.tech-sub')!;
  const nodes = new Map<BoonDef, HTMLButtonElement>();
  layout(tree);
  for (const b of BOONS) {
    const p = pos(b);
    const n = document.createElement('button');
    Object.assign(n.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${NODE_W}px`, height: `${NODE_H}px` });
    n.innerHTML = `<div class="tech-head">${icon(GOD_ICONS[b.god])}<b>${b.name}</b></div><p>${b.desc}</p><div class="tech-foot"></div>`;
    n.addEventListener('click', () => {
      if (!game.boons.offer(b.id)) {
        audio.play('error');
        return;
      }
      audio.play('stage');
      update();
    });
    tree.appendChild(n);
    nodes.set(b, n);
  }

  function foot(b: BoonDef, state: string) {
    if (state === 'done') return `${icon('check')} Granted`;
    if (game.stage < b.stage) return `${icon('lock')} ${STAGES[b.stage].name}`;
    if (state === 'locked') return `${icon('lock')} ${b.god === 'pandora' ? 'All boons of one god' : 'Needs the boon before'}`;
    return costHtml(game, game.boons.cost(b));
  }

  function update() {
    if (modal.classList.contains('hidden')) return;
    const altar = game.boons.altar;
    const greed = Math.round((BOON.costGrowth - 1) * 100);
    setHtml(
      sub,
      altar
        ? `Lay offerings on the altar for boons that last the whole game. Each boon granted makes the gods ask ${greed}% more for the next.`
        : `${icon('warning')} Build a Sanctuary and give it a priestess to make offerings.`,
    );
    for (const [b, n] of nodes) {
      const state = game.boons.state(b);
      // only touch classes when they change, so hover transitions are not restarted
      const cls = `tech-node boon ${state}${b.cursed ? ' cursed' : ''}${state === 'available' && (!altar || !game.canAfford(game.boons.cost(b))) ? ' poor' : ''}`;
      if (n.className !== cls) n.className = cls;
      setHtml(n.querySelector('.tech-foot')!, foot(b, state));
    }
    tree.querySelectorAll<SVGPathElement>('.links path').forEach((p) => p.classList.toggle('done', game.boons.granted.has(p.dataset.from as BoonDef['id'])));
  }

  addScrollCue(modal.querySelector<HTMLElement>('.tree-scroll')!);
  const open = () => {
    modal.classList.remove('hidden');
    update();
  };
  const close = () => modal.classList.add('hidden');
  modal.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target === modal || target.closest('[data-action="close"]')) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || modal.classList.contains('hidden')) return;
    e.preventDefault();
    close();
  });
  document.getElementById('btn-gods')!.addEventListener('click', open);
  return { open, close, update, isOpen: () => !modal.classList.contains('hidden') };
}
