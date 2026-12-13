// Tutorial pointer: rings the button, card or tab to click for the current step, or hands the map the tile to mark.
import { CENTER } from '../game/island';
import type { NodeType, Tool } from '../game/defs';
import type { Game } from '../game/game';
import type { TutorialStep } from './tutorialSteps';

export interface PointerTargets {
  /** The build menu's card or tab to click to pick a tool, null once it is in hand. */
  wayTo(tool: Tool): HTMLElement | null;
  /** Marks a tile on the map, or none. */
  markTile(tile: { x: number; y: number } | null): void;
}

export class TutorialPointer {
  private ringed: Element | null = null;
  /** The marked tree or rock, looked for again only when the map changes. */
  private found: { node: NodeType; revision: number; tile: { x: number; y: number } | null } | null = null;

  constructor(
    private game: Game,
    private targets: PointerTargets,
  ) {}

  /** Points at what a step asks for; null to point at nothing. */
  show(point: TutorialStep['point'] | null) {
    this.targets.markTile(point && 'node' in point ? this.nearest(point.node) : null);
    this.ring(point && this.element(point));
  }

  private element(point: TutorialStep['point']) {
    if ('tool' in point) return this.targets.wayTo(point.tool);
    if ('elements' in point) return point.elements.map(firstInSight).find(Boolean) ?? null;
    return null;
  }

  private ring(e: Element | null) {
    if (e === this.ringed) return;
    // an attribute, not a class: some elements have their whole class list rewritten as they change
    this.ringed?.removeAttribute('data-point-here');
    e?.setAttribute('data-point-here', '');
    this.ringed = e;
  }

  /** The tree or rock of a kind closest to the Agora. */
  private nearest(node: NodeType) {
    const { game } = this;
    if (this.found?.node === node && this.found.revision === game.mapRevision) return this.found.tile;
    const far = (t: { x: number; y: number }) => Math.hypot(t.x - CENTER, t.y - CENTER);
    const all = game.tiles.filter((t) => t.node === node && game.isActive(t.x, t.y));
    const tile = all.length ? all.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
    this.found = { node, revision: game.mapRevision, tile };
    return tile;
  }
}

const firstInSight = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((e) => e.offsetParent);
