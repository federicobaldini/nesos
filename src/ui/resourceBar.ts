// Top bar resources, in one bar: core chips, goods pinned by the player, the Goods drop-down with trade-order and pin toggles, and the music button.
import { audio } from '../audio/audio';
import { EDIBLES, RESOURCE_GROUPS, RESOURCE_IDS, RESOURCES, type ResourceId } from '../game/defs';
import type { Game } from '../game/game';
import { $, Dropdown, el, fitX, fmt, fmtRate, setHtml, setText } from './dom';
import { bareIcon, icon } from './icons';
import { tradable } from '../game/trade';
import { ResourceTip } from './resourceTip';

const PIN_KEY = 'nesos-pinned';
/** Order of the always-visible resources in the top bar; the food chip (every edible good together) follows the first. */
const CORE_ORDER: ResourceId[] = ['gold', 'wisdom'];
/** With more chips than this the bar switches to its compact layout. */
const CROWDED_BAR = 9;
/** A good running down below this amount lights the warning dot on the Goods button. */
const LOW_STOCK = 30;

interface Chip {
  root: HTMLElement;
  amt: HTMLElement;
  rate: HTMLElement;
  sell?: HTMLElement;
}
interface GoodsRow extends Chip {
  pin: HTMLElement;
}

export class ResourceBar {
  private chips = new Map<ResourceId, Chip>();
  private food: Chip;
  /** The goods the player pinned, behind a Greek key band: hidden together when there are none. */
  private pins = el('div', 'res-pins');
  private rows = new Map<ResourceId, GoodsRow>();
  private goods: Dropdown;
  private tip: ResourceTip;
  /** Goods the player pinned to the top bar (a UI preference, kept outside the save). */
  private pinned = new Set<ResourceId>(JSON.parse(localStorage.getItem(PIN_KEY) ?? '[]'));

  constructor(
    private game: Game,
    private refresh: () => void,
    private openTrade: () => void,
  ) {
    this.tip = new ResourceTip(game);
    const core = el('div', 'res-group');
    for (const r of CORE_ORDER) core.appendChild(this.buildChip(r));
    this.food = this.buildFoodChip();
    core.children[0].after(this.food.root);
    const pinnable = el('div', 'res-group');
    for (const r of RESOURCE_IDS.filter((id) => !CORE_ORDER.includes(id))) pinnable.appendChild(this.buildChip(r));
    this.pins.append(el('span', 'res-key'), pinnable);
    const strip = el('div', 'res-strip');
    strip.append(core, this.pins);
    const btn = el('button', 'goods-btn', `${bareIcon('storehouse')}<b>Goods</b>${icon('caret', 'caret')}<span class="dot"></span>`);
    btn.title = 'All goods: amounts, trade orders and pinning to the bar';
    const bar = el('div', 'res-bar');
    bar.append(strip, btn);
    $('resources').appendChild(bar);
    this.goods = new Dropdown(btn, this.buildGoodsPanel(), (r, w) => fitX(r.left + r.width / 2 - w / 2, w), refresh);
    this.setupMusicButton();
  }

  /** Hold, sell, buy: the full order with its stock limit is set in the Trade window. */
  private cycleOrder(r: ResourceId) {
    this.game.trade.cycle(r);
    this.refresh();
  }

  private buildChip(r: ResourceId) {
    const def = RESOURCES[r];
    const chip = el('div', 'res');
    this.tip.attach(chip, r);
    const amt = el('span', 'amt', '0');
    const rate = el('span', 'rate');
    const nums = el('span', 'nums');
    nums.append(amt, rate);
    chip.append(el('span', 'ic', icon(r)), nums);
    let sell: HTMLElement | undefined;
    if (tradable(r)) {
      sell = el('button', 'sell', icon('sell'));
      sell.title = `Trade order for ${def.name.toLowerCase()}: hold, sell or buy at harbors`;
      sell.addEventListener('click', () => this.cycleOrder(r));
      chip.appendChild(sell);
    }
    this.chips.set(r, { root: chip, amt, rate, sell });
    return chip;
  }

  /** All food in one chip: citizens eat a little of every edible good. */
  private buildFoodChip(): Chip {
    const chip = el('div', 'res');
    this.tip.attach(chip, 'food');
    const amt = el('span', 'amt', '0');
    const rate = el('span', 'rate');
    const nums = el('span', 'nums');
    nums.append(amt, rate);
    chip.append(el('span', 'ic', icon('food')), nums);
    return { root: chip, amt, rate };
  }

  /** Every non-core resource, grouped, with sell and pin toggles. */
  private buildGoodsPanel() {
    const panel = el('div', 'panel goods-panel hidden');
    for (const g of RESOURCE_GROUPS) {
      panel.appendChild(el('div', 'goods-group', g.name));
      for (const r of RESOURCE_IDS.filter((id) => RESOURCES[id].group === g.id)) panel.appendChild(this.buildGoodsRow(r, g.id));
    }
    const trade = el('button', 'btn goods-trade', `${bareIcon('harbor')} Trade window`);
    trade.addEventListener('click', () => this.openTrade());
    panel.appendChild(trade);
    return panel;
  }

  private buildGoodsRow(r: ResourceId, group: string) {
    const def = RESOURCES[r];
    const row = el('div', 'goods-row');
    row.dataset.group = group;
    const amt = el('span', 'g-amt');
    const rate = el('span', 'g-rate');
    row.append(el('span', 'g-ic', icon(r)), el('span', 'g-name', def.name), amt, rate);
    let sell: HTMLElement | undefined;
    if (tradable(r)) {
      sell = el('button', 'g-sell');
      sell.title = 'Hold, sell or buy at harbors: set the stock to keep in the Trade window';
      sell.addEventListener('click', () => this.cycleOrder(r));
      row.appendChild(sell);
    } else row.appendChild(el('span'));
    const pin = el('button', 'g-pin', icon('pin'));
    pin.title = 'Pin to the top bar';
    pin.addEventListener('click', () => this.togglePin(r));
    row.appendChild(pin);
    this.rows.set(r, { root: row, amt, rate, sell, pin });
    return row;
  }

  private togglePin(r: ResourceId) {
    if (this.pinned.has(r)) this.pinned.delete(r);
    else this.pinned.add(r);
    localStorage.setItem(PIN_KEY, JSON.stringify([...this.pinned]));
    this.refresh();
  }

  private setupMusicButton() {
    const music = $('btn-music');
    const label = () => (music.innerHTML = icon(audio.musicVolume > 0 ? 'music' : 'musicOff'));
    label();
    music.addEventListener('click', () => {
      audio.setMusicVolume(audio.musicVolume > 0 ? 0 : 0.5);
      label();
    });
  }

  /** A resource shows up once its stage is reached or the player has some. */
  private unlocked(r: ResourceId) {
    const unlock = RESOURCES[r].stage;
    return unlock === undefined || this.game.stage >= unlock || this.game.res[r] >= 1;
  }

  update() {
    const g = this.game;
    this.tip.update();
    let shown = 0;
    let pinned = 0;
    for (const [r, c] of this.chips) {
      const visible = this.unlocked(r) && (RESOURCES[r].group === 'core' || this.pinned.has(r));
      c.root.classList.toggle('hidden', !visible);
      if (visible) shown++;
      if (visible && this.pinned.has(r)) pinned++;
      setText(c.amt, fmt(g.res[r]));
      setText(c.rate, fmtRate(g.rates[r]));
      c.rate.className = 'rate ' + (g.rates[r] < 0 ? 'neg' : 'pos');
      if (c.sell) this.showOrder(r, c.sell, false);
    }
    this.pins.classList.toggle('hidden', !pinned);
    shown++;
    const foodRate = EDIBLES.reduce((n, r) => n + g.rates[r], 0);
    setText(this.food.amt, fmt(g.foodStock()));
    setText(this.food.rate, fmtRate(foodRate));
    this.food.rate.className = 'rate ' + (foodRate < 0 ? 'neg' : 'pos');
    this.updateGoods();
    const many = shown > CROWDED_BAR;
    $('resources').classList.toggle('many', many);
    document.querySelector('.brand')?.classList.toggle('crowded', many);
    this.goods.place();
  }

  /** Goods panel rows, and a warning dot on the button when a good is running out. */
  private updateGoods() {
    const g = this.game;
    let short = false;
    const open = this.goods.isOpen;
    for (const [r, row] of this.rows) {
      const on = this.unlocked(r);
      row.root.classList.toggle('hidden', !on);
      if (on && g.rates[r] < -0.01 && g.res[r] < LOW_STOCK) short = true;
      if (!open || !on) continue;
      setText(row.amt, fmt(g.res[r]));
      setText(row.rate, fmtRate(g.rates[r]));
      row.rate.className = 'g-rate ' + (g.rates[r] < -0.01 ? 'neg' : 'pos');
      if (row.sell) this.showOrder(r, row.sell, true);
      row.pin.classList.toggle('on', this.pinned.has(r));
    }
    if (open) this.hideEmptyGroups();
    this.goods.button.classList.toggle('alert', short);
  }

  private showOrder(r: ResourceId, btn: HTMLElement, label: boolean) {
    const mode = this.game.trade.orders[r].mode;
    btn.classList.toggle('on', mode !== 'hold');
    const name = mode === 'buy' ? 'Buy' : mode === 'sell' ? 'Sell' : 'Hold';
    setHtml(btn, icon(mode === 'buy' ? 'buy' : 'sell') + (label ? `<span>${name}</span>` : ''));
  }

  /** Group headings with no visible goods under them are hidden. */
  private hideEmptyGroups() {
    this.goods.panel.querySelectorAll<HTMLElement>('.goods-group').forEach((h) => {
      let n = h.nextElementSibling;
      let any = false;
      while (n && n.classList.contains('goods-row')) {
        if (!n.classList.contains('hidden')) any = true;
        n = n.nextElementSibling;
      }
      h.classList.toggle('hidden', !any);
    });
  }
}
