// Technology tree modal: branches as rows, tiers as columns, lines for prerequisites.
import { audio } from '../audio/audio';
import { RESOURCES, TECHS, TECH_BRANCHES, type TechDef, type Cost } from '../game/defs';
import type { Game } from '../game/game';
import { costEntries } from '../game/types';
import { STAGES } from '../game/defs';
import { icon, type IconId } from './icons';
import { addScrollCue } from './scrollCue';
import { fmt } from './dom';

const NODE_W = 214;
const NODE_H = 124;
const GAP_X = 34;
const GAP_Y = 14;
const LABEL_W = 110;

function techIcon(t: TechDef): IconId {
  const e = t.effects[0];
  if (e.kind === 'click') return 'tools';
  if (e.kind === 'production') return e.building;
  if (e.kind === 'sell') return 'harbor';
  if (e.kind === 'housing') return 'house';
  if (e.kind === 'transport') return 'cart';
  if (e.kind === 'price') return e.res;
  if (e.kind === 'foodUse') return 'food';
  if (e.kind === 'growth') return 'people';
  if (e.kind === 'haulFree') return 'road';
  if (e.kind === 'buildCost') return 'tools';
  if (e.kind === 'soldierStrength') return 'shield';
  if (e.kind === 'raidLoot') return 'storehouse';
  if (e.kind === 'raidInterval' || e.kind === 'fleetSpeed') return 'harbor';
  if (e.kind === 'expeditionLoot') return 'gold';
  if (e.kind === 'offeringCost') return 'sanctuary';
  return 'scroll';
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

  const pos = (t: TechDef) => {
    const row = TECH_BRANCHES.findIndex((b) => b.id === t.branch);
    return { x: LABEL_W + t.tier * (NODE_W + GAP_X), y: row * (NODE_H + GAP_Y) };
  };

  // static layout: branch labels, prerequisite lines, nodes
  const tiers = Math.max(...TECHS.map((t) => t.tier)) + 1;
  tree.style.width = `${LABEL_W + tiers * NODE_W + (tiers - 1) * GAP_X}px`;
  tree.style.height = `${TECH_BRANCHES.length * (NODE_H + GAP_Y) - GAP_Y}px`;
  TECH_BRANCHES.forEach((b, i) => {
    tree.insertAdjacentHTML('beforeend', `<div class="branch" style="top:${i * (NODE_H + GAP_Y)}px;height:${NODE_H}px">${b.name}</div>`);
  });
  const lines = TECHS.flatMap((t) =>
    t.requires.map((r) => {
      const from = TECHS.find((o) => o.id === r)!;
      const a = pos(from);
      const cross = from.branch !== t.branch;
      const b = pos(t);
      const x1 = a.x + NODE_W;
      const y1 = a.y + NODE_H / 2;
      const x2 = b.x;
      const y2 = b.y + NODE_H / 2;
      const mx = (x1 + x2) / 2;
      return `<path ${cross ? 'class="cross" ' : ''}data-from="${r}" data-to="${t.id}" d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}"/>`;
    }),
  );
  tree.insertAdjacentHTML('beforeend', `<svg class="links" width="100%" height="100%">${lines.join('')}</svg>`);
  for (const t of TECHS) {
    const p = pos(t);
    const n = document.createElement('button');
    n.className = 'tech-node';
    n.style.left = `${p.x}px`;
    n.style.top = `${p.y}px`;
    n.style.width = `${NODE_W}px`;
    n.style.height = `${NODE_H}px`;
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
