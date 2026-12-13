// HUD: wires the DOM overlay components (resource bar, citizens, build menu, stage, info, war and rival panels, trade window, raid banner, tutorial, requests) and shows toasts.
import type { BuildingId, Tool } from '../game/defs';
import type { Game } from '../game/game';
import type { Rival } from '../game/rivals';
import type { Building, ToastKind } from '../game/types';
import { BuildMenu } from './buildMenu';
import { CitizensPanel } from './citizens';
import { $, el } from './dom';
import { icon, type IconId } from './icons';
import { InfoPanel } from './infoPanel';
import { MoodBar } from './moodBar';
import { RaidBanner } from './raidBanner';
import { RivalPanel } from './rivalPanel';
import { RequestCard } from './requestCard';
import { ResourceBar } from './resourceBar';
import { StagePanel } from './stagePanel';
import { TradePanel } from './tradePanel';
import { Tutorial } from './tutorial';
import { UndoButton } from './undoButton';
import { WarPanel } from './warPanel';

export interface Controller {
  buildType: Tool | null;
  selected: Building | null;
  setBuild(id: Tool | null): void;
  select(b: Building | null): void;
  /** Takes back the last building placed. */
  undoBuild(): void;
  reset(): void;
  openTech(): void;
  openGods(): void;
  /** Centres the map on a tile. */
  lookAt(x: number, y: number): void;
  /** Points an arrow at a tile on the map, or at none. */
  markTile(tile: { x: number; y: number } | null): void;
  /** Building types picked out on the map (shared with the renderer). */
  highlight: Set<BuildingId>;
  /** The happiness view is on; it and the highlights exclude each other. */
  moodView: boolean;
  showMoods(on: boolean): void;
}

/** Most toasts on screen at once. */
const MAX_TOASTS = 4;
/** Milliseconds a toast stays before fading, and the fade itself. */
const TOAST_SHOW = 3200;
const TOAST_FADE = 400;

export class Hud {
  private resources: ResourceBar;
  private citizens: CitizensPanel;
  private moods: MoodBar;
  private menu: BuildMenu;
  private stage: StagePanel;
  private info: InfoPanel;
  private raid: RaidBanner;
  private rival: RivalPanel;
  private war: WarPanel;
  private trade: TradePanel;
  private tutorial: Tutorial;
  private request: RequestCard;
  private undo: UndoButton;
  private toastsEl = $('toasts');

  constructor(game: Game, ctrl: Controller) {
    const refresh = () => this.update();
    this.resources = new ResourceBar(game, refresh, () => this.trade.show(true));
    this.menu = new BuildMenu(game, ctrl);
    this.undo = new UndoButton(game, () => ctrl.undoBuild());
    this.citizens = new CitizensPanel(game, ctrl, refresh);
    this.moods = new MoodBar(game, ctrl);
    this.stage = new StagePanel(game, () => ctrl.openTech(), refresh);
    this.trade = new TradePanel(game, refresh);
    const openTrade = () => this.trade.show(true);
    this.info = new InfoPanel(game, ctrl, (id) => this.citizens.toggleHighlight(id), openTrade, () => ctrl.openGods(), refresh);
    this.raid = new RaidBanner(game);
    this.tutorial = new Tutorial(game, { wayTo: (tool) => this.menu.wayTo(tool), markTile: (tile) => ctrl.markTile(tile) });
    this.request = new RequestCard(game, refresh);
    this.rival = new RivalPanel(game);
    this.war = new WarPanel(game, (r) => {
      this.showRival(r);
      ctrl.lookAt(r.x, r.y);
    });
    $('btn-war').addEventListener('click', () => this.toggleWar());
    $('btn-trade').addEventListener('click', () => this.trade.show(!this.trade.isOpen));
  }

  /** Open or close the war panel; it shares its side of the screen with the building and rival panels. */
  toggleWar() {
    const open = !this.war.isOpen;
    if (open) this.showRival(null);
    this.war.show(open);
  }
  get tradeOpen() {
    return this.trade.isOpen;
  }
  get warOpen() {
    return this.war.isOpen;
  }

  /** Open the panel of a rival island clicked on the map, or close it. */
  showRival(r: Rival | null) {
    if (r) this.war.show(false);
    this.rival.show(r);
  }
  get rivalOpen() {
    return this.rival.isOpen;
  }

  /** Called when a tool is chosen by keyboard: jump to its tab. */
  revealTool(id: Tool) {
    this.menu.revealTool(id);
  }

  restartTutorial() {
    this.tutorial.restart();
  }

  toast(text: string, kind: ToastKind = 'info') {
    const last = this.toastsEl.lastElementChild;
    if (last && !last.classList.contains('out') && last.textContent === text) return;
    const ic: IconId = kind === 'error' ? 'warning' : kind === 'good' ? 'star' : 'info';
    const t = el('div', `toast ${kind}`, `${icon(ic)}<span>${text}</span>`);
    this.toastsEl.appendChild(t);
    setTimeout(() => t.classList.add('out'), TOAST_SHOW);
    setTimeout(() => t.remove(), TOAST_SHOW + TOAST_FADE);
    while (this.toastsEl.children.length > MAX_TOASTS) this.toastsEl.firstChild!.remove();
  }

  update() {
    this.resources.update();
    this.citizens.update();
    this.moods.update();
    this.menu.update();
    this.undo.update();
    this.stage.update();
    this.info.update();
    this.raid.update();
    this.rival.update();
    this.war.update();
    this.trade.update();
    this.tutorial.update();
    this.request.update();
  }
}
