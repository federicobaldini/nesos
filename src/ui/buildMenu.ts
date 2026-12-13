// Build menu: category tabs, a card per tool or building with its live cost, and the hover tooltip.
import { BUILDINGS, BUILD_ORDER, DEMOLISH_COST, MAX_ADJACENT_NODES, NODES, STAGES, type BuildingId, type Cost, type Tool } from '../game/defs';
import type { Game } from '../game/game';
import { outputsOf } from '../game/town';
import { buildingPicture } from '../render/buildingPicture';
import { $, costHtml, el, fitX, ioHtml, setHtml, tipRow, uiScale } from './dom';
import { icon, type IconId } from './icons';
import { addScrollCue } from './scrollCue';

interface Category {
  name: string;
  icon: IconId;
  items: Tool[];
}
export const CATEGORIES: Category[] = [
  { name: 'City', icon: 'house', items: ['house', 'sanctuary', 'baths', 'school', 'theater', 'academy', 'greatTemple'] },
  { name: 'Food', icon: 'bread', items: ['fishery', 'orchard', 'garden', 'mill'] },
  { name: 'Resources', icon: 'wood', items: ['woodcutter', 'quarry', 'olivegrove', 'vineyard', 'fold', 'mine', 'papermaker'] },
  { name: 'Workshops', icon: 'oil', items: ['oilpress', 'winery', 'weaver', 'sawmill', 'kiln', 'foundry', 'scriptorium'] },
  { name: 'Sea & war', icon: 'harbor', items: ['harbor', 'storehouse', 'lighthouse', 'barracks'] },
  { name: 'Decor', icon: 'statue', items: ['cypresses', 'flowers', 'shrine', 'pergola', 'exedra', 'fountain', 'sundial', 'statue', 'mosaic', 'tholos'] },
];
/** Tools always at hand, beside the tabs. */
const TOOLS: ToolOnly[] = ['road', 'demolish'];

type ToolOnly = 'road' | 'demolish';
const TOOL_INFO: Record<ToolOnly, { name: string; key: string; desc: string }> = {
  road: {
    name: 'Road',
    key: 'R',
    desc: 'Every building must touch a road linked to the Agora to work. Click and drag to paint.',
  },
  demolish: {
    name: 'Demolish',
    key: 'X',
    desc: 'Hired workers tear down roads and buildings (50% of the materials back) and clear pines and rocks for free (+5 resources). Drag to clear.',
  },
};
const isToolOnly = (id: Tool): id is ToolOnly => id === 'road' || id === 'demolish';

/** What a card shows: the building as it stands on the map, or the tool's icon. */
const picture = (id: Tool) => (isToolOnly(id) ? icon(id) : `<img src="${buildingPicture(id)}" alt="">`);

const PLACEMENT_TEXT = { land: 'Anywhere on land', grass: 'On grass (not sand)', coast: 'On the coast' };

/** Number key for one of the first nine buildings, or '' for the rest. */
function hotkey(id: Tool) {
  if (isToolOnly(id)) return TOOL_INFO[id].key;
  const n = BUILD_ORDER.indexOf(id) + 1;
  return n <= 9 ? String(n) : '';
}

interface Card {
  root: HTMLButtonElement;
  picture: HTMLElement;
  costEl: HTMLElement;
}

/** What the build menu needs from the input controller. */
export interface BuildPicker {
  readonly buildType: Tool | null;
  setBuild(id: Tool | null): void;
}

export class BuildMenu {
  private cards = new Map<Tool, Card>();
  private tabs: HTMLButtonElement[] = [];
  private tab = 0;
  private hovered: Tool | null = null;
  private tooltipEl = $('build-tooltip');
  private refreshCue: () => void;

  constructor(
    private game: Game,
    private picker: BuildPicker,
  ) {
    const tabsEl = $('build-tabs');
    CATEGORIES.forEach((c, i) => {
      const t = el('button', 'tab', `${icon(c.icon)} ${c.name}`);
      t.addEventListener('click', () => this.showTab(i));
      tabsEl.appendChild(t);
      this.tabs.push(t);
    });
    const tools = $('build-tools');
    for (const id of TOOLS) tools.appendChild(this.buildCard(id));
    const bar = $('buildbar');
    for (const c of CATEGORIES) for (const id of c.items) bar.appendChild(this.buildCard(id));
    this.refreshCue = addScrollCue(bar);
    this.showTab(0);
  }

  private buildCard(id: Tool) {
    const name = isToolOnly(id) ? TOOL_INFO[id].name : BUILDINGS[id].name;
    const root = el('button', 'card', `<span class="key">${hotkey(id)}</span><span class="big"></span><span class="name">${name}</span>`);
    const big = root.querySelector<HTMLElement>('.big')!;
    if (isToolOnly(id)) setHtml(big, picture(id));
    const costEl = el('span', 'costs');
    root.appendChild(costEl);
    root.addEventListener('click', () => {
      if (!root.classList.contains('locked')) this.picker.setBuild(this.picker.buildType === id ? null : id);
    });
    root.addEventListener('mouseenter', () => {
      this.hovered = id;
      this.renderTooltip();
    });
    root.addEventListener('mouseleave', () => {
      this.hovered = null;
      this.tooltipEl.classList.add('hidden');
    });
    this.cards.set(id, { root, picture: big, costEl });
    return root;
  }

  showTab(i: number) {
    this.tab = i;
    this.tabs.forEach((t, j) => t.classList.toggle('on', j === i));
    for (const [id, c] of this.cards) {
      if (isToolOnly(id)) continue;
      const shown = CATEGORIES[i].items.includes(id);
      c.root.classList.toggle('hidden', !shown);
      // painted the first time its tab is opened, so starting the game does not wait for all of them
      if (shown) setHtml(c.picture, picture(id));
    }
    this.refreshCue();
  }

  /** Where to click next to pick a tool: its card, or first the tab that holds it; null once it is in hand. */
  wayTo(id: Tool): HTMLElement | null {
    if (this.picker.buildType === id) return null;
    if (isToolOnly(id) || CATEGORIES[this.tab].items.includes(id)) return this.cards.get(id)!.root;
    return this.tabs[CATEGORIES.findIndex((c) => c.items.includes(id))];
  }

  /** Called when a tool is chosen by keyboard: jump to its tab. */
  revealTool(id: Tool) {
    const i = CATEGORIES.findIndex((c) => c.items.includes(id));
    if (i >= 0 && i !== this.tab) this.showTab(i);
  }

  update() {
    const g = this.game;
    for (const [id, c] of this.cards) {
      const { cost, locked } = isToolOnly(id) ? this.updateToolCard(id, c) : this.updateBuildingCard(id, c);
      c.root.classList.toggle('locked', locked);
      c.root.classList.toggle('poor', !locked && !g.canAfford(cost));
      c.root.classList.toggle('active', this.picker.buildType === id);
    }
    this.tabs.forEach((t, i) => {
      const anyOpen = CATEGORIES[i].items.some((id) => isToolOnly(id) || g.stage >= BUILDINGS[id].stage);
      t.classList.toggle('dim', !anyOpen);
    });
    if (this.hovered) this.renderTooltip();
  }

  private updateToolCard(id: ToolOnly, c: Card) {
    const cost = id === 'road' ? this.game.roadCost : {};
    setHtml(c.costEl, costHtml(this.game, cost));
    return { cost, locked: false };
  }

  private updateBuildingCard(id: BuildingId, c: Card) {
    const g = this.game;
    const def = BUILDINGS[id];
    const cost = g.costOf(id);
    const maxed = !!def.maxCount && g.count(id) >= def.maxCount;
    const locked = g.stage < def.stage || maxed;
    const lockText = maxed ? 'Built' : `${icon('lock')} ${STAGES[def.stage].name}`;
    // a card says what the building costs, or why it cannot be built
    setHtml(c.costEl, locked ? `<span class="lock">${lockText}</span>` : costHtml(g, cost));
    return { cost, locked };
  }

  private renderTooltip() {
    const id = this.hovered;
    if (!id) return;
    const tip = this.tooltipEl;
    tip.innerHTML = isToolOnly(id) ? this.toolTip(id) : this.buildingTip(id);
    tip.classList.remove('hidden');
    // the menu is centred with a transform, so the tooltip is placed within it, not within the window
    const k = uiScale();
    const menu = tip.parentElement!.getBoundingClientRect();
    const card = this.cards.get(id)!.root.getBoundingClientRect();
    const w = tip.offsetWidth * k;
    tip.style.left = `${(fitX(card.left + card.width / 2 - w / 2, w) - menu.left) / k}px`;
  }

  private toolTip(id: ToolOnly) {
    const g = this.game;
    const info = TOOL_INFO[id];
    const costs =
      id === 'road'
        ? tipRow('Cost per tile', costHtml(g, g.roadCost))
        : tipRow('Road', costHtml(g, { gold: DEMOLISH_COST.road })) + tipRow('Building', costHtml(g, { gold: g.demolishTerms.fee }));
    return `<div class="tip-head"><span class="big">${icon(id)}</span><b>${info.name}</b><kbd>${info.key}</kbd></div><p>${info.desc}</p>${costs}`;
  }

  private buildingTip(id: BuildingId) {
    const g = this.game;
    const def = BUILDINGS[id];
    const rows: string[] = [tipRow('Cost', costHtml(g, g.costOf(id)))];
    if (def.workers) {
      const crew = crewTerms(id);
      rows.push(tipRow(crew.name, `${icon(crew.icon)} up to ${def.workers}`));
    }
    if (def.popCap) rows.push(tipRow('Houses', `${icon('people')} +${def.popCap}`));
    if (def.mood) rows.push(moodRow(def.mood));
    rows.push(...ioRows(def.consumes, outputsOf(g, id), def.sells));
    const place = PLACEMENT_TEXT[def.placement === 'grass' && g.bonuses.sandFarms ? 'land' : def.placement];
    rows.push(tipRow('Place', def.decor ? place : `${place} · by a road`));
    if (def.size) rows.push(tipRow('Site', `${def.size} × ${def.size} clear tiles`));
    if (def.needsAdjacent) rows.push(tipRow('Bonus', `×1 per adjacent ${NODES[def.needsAdjacent].name.toLowerCase()} (max ${MAX_ADJACENT_NODES})`));
    const key = hotkey(id);
    const lock = g.stage < def.stage ? `<div class="tip-lock">${icon('lock')} Unlocks when your island becomes a ${STAGES[def.stage].name}</div>` : '';
    return `<div class="tip-head"><span class="big">${picture(id)}</span><b>${def.name}</b>${key ? `<kbd>${key}</kbd>` : ''}</div>
      <p>${def.desc}</p>${rows.join('')}${lock}`;
  }
}

/** What a building's crew is called: soldiers in the barracks, workers everywhere else. */
export function crewTerms(type: BuildingId): { name: string; icon: IconId } {
  return type === 'barracks' ? { name: 'Hoplites', icon: 'shield' } : { name: 'Workers', icon: 'worker' };
}

/** How a building cheers the cottages around it, or annoys them. */
export function moodRow({ amount, radius }: { amount: number; radius: number }) {
  return tipRow('Mood', `${icon('heart')} ${amount > 0 ? '+' : '−'}${Math.abs(amount)}% · ${radius} tiles`);
}

/** Uses / Makes / Ships rows for a building's inputs, outputs and selling. */
export function ioRows(consumes?: Cost, produces?: Cost, sells?: number) {
  const rows: string[] = [];
  if (consumes) rows.push(tipRow('Uses', `${ioHtml(consumes)} /s`));
  if (produces && Object.keys(produces).length) rows.push(tipRow('Makes', `${ioHtml(produces)} /s`));
  if (sells) rows.push(tipRow('Ships', `${sells} goods/s`));
  return rows;
}
