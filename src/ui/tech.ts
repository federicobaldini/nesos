// Technology tree modal: branches as rows, tiers as columns, lines for prerequisites; two discoveries to choose between stand one above the other.
import { audio } from '../audio/audio';
import { RESOURCES, STAGES, TECHS, TECH_BRANCHES, type Cost, type TechDef, type TechEffect } from '../game/defs';
import type { Game } from '../game/game';
import { costEntries } from '../game/types';
import { icon, type IconId } from './icons';
import { addScrollCue } from './scrollCue';
import { fmt } from './dom';

const NODE_W = 214;
const NODE_H = 124;
const GAP_X = 34;
const GAP_Y = 14;
/** A node with a twin is a little lower, and this far from it: the "or" goes between them. */
const TWIN_H = 110;
const TWIN_GAP = 10;
const LABEL_W = 110;

const EFFECT_ICONS: Partial<Record<TechEffect['kind'], IconId>> = {
  click: 'tools',
  sell: 'harbor',
  housing: 'house',
  transport: 'cart',
  foodUse: 'food',
  growth: 'people',
  haulFree: 'road',
  buildCost: 'tools',
  soldierStrength: 'shield',
  raidLoot: 'storehouse',
  raidInterval: 'harbor',
  fleetSpeed: 'harbor',
  expeditionLoot: 'gold',
  offeringCost: 'sanctuary',
  mood: 'heart',
  feast: 'theater',
  sandFarms: 'vineyard',
  happyOutput: 'heart',
};

function techIcon(t: TechDef): IconId {
  const e = t.effects[0];
  if (e.kind === 'production' || e.kind === 'companions') return e.building;
  if (e.kind === 'price' || e.kind === 'byproduct') return e.res;
  if (t.effects.some((o) => o.kind === 'moodCap')) return 'megaron';
  return EFFECT_ICONS[e.kind] ?? 'scroll';
}

/** An offering or research cost, each good marked when the player is short of it. */
export function costHtml(game: Game, cost: Cost) {
  return costEntries(cost)
    .map(([r, v]) => `<span class="cost ${game.res[r] < v ? 'short' : ''}" title="${RESOURCES[r].name}">${icon(r)}${fmt(v)}</span>`)
    .join('');
}

export function setupTechTree(game: Game) {
  const modal = document.getElementById('tech')!;
  const tree = modal.querySelector<HTMLElement>('.tree')!;
  const nodes = new Map<string, HTMLButtonElement>();

  // a branch with a choice in it needs a row for two
  const rowH = TECH_BRANCHES.map((b) => (TECHS.some((t) => t.branch === b.id && t.twin) ? 2 * TWIN_H + TWIN_GAP : NODE_H));
  const rowY = rowH.map((_, i) => rowH.slice(0, i).reduce((y, h) => y + h + GAP_Y, 0));
  const isSecond = (t: TechDef) => !!t.twin && TECHS.findIndex((o) => o.id === t.twin) < TECHS.indexOf(t);

  /** Top left corner and height of a node. */
  const pos = (t: TechDef) => {
    const row = TECH_BRANCHES.findIndex((b) => b.id === t.branch);
    const x = LABEL_W + t.tier * (NODE_W + GAP_X);
    if (!t.twin) return { x, y: rowY[row] + (rowH[row] - NODE_H) / 2, h: NODE_H };
    return { x, y: rowY[row] + (isSecond(t) ? TWIN_H + TWIN_GAP : 0), h: TWIN_H };
  };
  const nameOf = (id: string) => TECHS.find((t) => t.id === id)!.name;
  /** Each prerequisite with the twin that does as well. */
  const links = TECHS.flatMap((t) => t.requires.flatMap((r) => TECHS.filter((o) => o.id === r || o.twin === r).map((from) => ({ from, to: t }))));

  // static layout: branch labels, prerequisite lines, nodes
  const tiers = Math.max(...TECHS.map((t) => t.tier)) + 1;
  tree.style.width = `${LABEL_W + tiers * NODE_W + (tiers - 1) * GAP_X}px`;
  tree.style.height = `${rowY.at(-1)! + rowH.at(-1)!}px`;
  TECH_BRANCHES.forEach((b, i) => {
    tree.insertAdjacentHTML('beforeend', `<div class="branch" style="top:${rowY[i]}px;height:${rowH[i]}px">${b.name}</div>`);
  });
  const lines = links.map(({ from, to }) => {
    const a = pos(from);
    const b = pos(to);
    const x1 = a.x + NODE_W;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const mx = (x1 + x2) / 2;
    return `<path ${from.branch !== to.branch ? 'class="cross" ' : ''}data-from="${from.id}" d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}"/>`;
  });
  tree.insertAdjacentHTML('beforeend', `<svg class="links" width="100%" height="100%">${lines.join('')}</svg>`);
  for (const t of TECHS) {
    const p = pos(t);
    const n = document.createElement('button');
    n.className = 'tech-node';
    n.style.left = `${p.x}px`;
    n.style.top = `${p.y}px`;
    n.style.width = `${NODE_W}px`;
    n.style.height = `${p.h}px`;
    n.dataset.id = t.id;
    n.innerHTML = `<div class="tech-head">${icon(techIcon(t))}<b>${t.name}</b></div><p>${t.desc}</p><div class="tech-foot"></div>`;
    n.addEventListener('click', () => {
      if (game.research(t.id)) {
        audio.play('coin');
        update();
      }
    });
    tree.appendChild(n);
    nodes.set(t.id, n);
    if (isSecond(t)) tree.insertAdjacentHTML('beforeend', `<span class="tech-or" style="left:${p.x + NODE_W / 2}px;top:${p.y - TWIN_GAP / 2}px">or</span>`);
  }

  function update() {
    if (modal.classList.contains('hidden')) return;
    for (const t of TECHS) {
      const n = nodes.get(t.id)!;
      const state = game.techState(t.id);
      // Only touch classes when they change, so hover transitions are not restarted.
      const cls = `tech-node ${state}${state === 'available' && !game.canAfford(t.cost) ? ' poor' : ''}`;
      if (n.className !== cls) n.className = cls;
      const foot =
        state === 'done'
          ? `${icon('check')} Discovered`
          : state === 'closed'
            ? `${icon('close')} You chose ${nameOf(t.twin!)}`
            : game.stage < t.stage
            ? `${icon('lock')} ${STAGES[t.stage].name}`
            : costHtml(game, t.cost);
      const foot_ = n.querySelector<HTMLElement>('.tech-foot')!;
      if (foot_.innerHTML !== foot) foot_.innerHTML = foot;
    }
    tree.querySelectorAll<SVGPathElement>('.links path').forEach((p) => p.classList.toggle('done', game.techs.has(p.dataset.from!)));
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
  document.getElementById('btn-tech')!.addEventListener('click', open);
  return { open, close, update, isOpen: () => !modal.classList.contains('hidden') };
}
