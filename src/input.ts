// Player input: the mouse on the map (click, paint roads, demolish, pan, zoom) and the keyboard shortcuts.
import { audio, type Sfx } from './audio/audio';
import { BUILD_ORDER, type ResourceId } from './game/defs';
import type { Game } from './game/game';
import type { Handwork } from './game/handwork';
import type { Renderer } from './render/renderer';
import type { Controller, Hud } from './ui/hud';
import type { Pause } from './ui/pause';
import type { Speed } from './ui/speed';

/** A window that a key opens and closes. */
interface Modal {
  open(): void;
  close(): void;
  isOpen(): boolean;
}

export interface InputTargets {
  canvas: HTMLCanvasElement;
  game: Game;
  renderer: Renderer;
  ctrl: Controller;
  hud: Hud;
  pause: Pause;
  speed: Speed;
  /** A window that takes the keyboard for itself is open. */
  blocked(): boolean;
  /** Windows opened and closed with a key. */
  modalKeys: Partial<Record<string, Modal>>;
}

/** Wires mouse and keyboard; returns what the main loop calls each frame to pan with the keys held down. */
export function setupInput(targets: InputTargets): { pan(dt: number): void } {
  setupMouse(targets);
  return setupKeyboard(targets);
}

function setupMouse(targets: InputTargets) {
  const { canvas, game, renderer, ctrl } = targets;
  // Left button: click / paint roads / demolish. Right or middle drag: pan. Right click: cancel tool.
  let drag: { x: number; y: number; camX: number; camY: number; moved: boolean; pan: boolean } | null = null;
  let lastPainted = -1;
  const painting = () => ctrl.buildType === 'road' || ctrl.buildType === 'demolish';

  function paintAt(sx: number, sy: number, first: boolean) {
    const t = renderer.pickTile(sx, sy);
    const key = t.y * 1000 + t.x;
    if (key === lastPainted) return;
    lastPainted = key;
    if (ctrl.buildType === 'road') {
      if (game.placeRoad(t.x, t.y, !first)) {
        renderer.addParticle(t.x, t.y, '', 'road');
        audio.play('road');
      }
    } else if (ctrl.buildType === 'demolish') {
      const b = game.buildingAt(t.x, t.y);
      const what = game.clearTile(t.x, t.y);
      if (what) {
        renderer.addParticle(t.x, t.y, '', what === 'node' ? 'woodcutter' : 'demolish');
        audio.play(what === 'node' ? 'chop' : 'demolish');
      }
      if (b && b === ctrl.selected) ctrl.select(null);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pan = e.button === 1 || e.button === 2 || !painting();
    drag = { x: e.clientX, y: e.clientY, camX: renderer.cam.x, camY: renderer.cam.y, moved: false, pan };
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 0 && painting()) {
      lastPainted = -1;
      paintAt(e.clientX, e.clientY, true);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    renderer.hover = ctrl.buildType ? renderer.pickTile(e.clientX, e.clientY) : renderer.pick(e.clientX, e.clientY);
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      if (drag.pan) canvas.classList.add('dragging');
    }
    if (!drag.pan) {
      paintAt(e.clientX, e.clientY, false);
    } else if (drag.moved) {
      renderer.cam.x = drag.camX - dx / renderer.cam.zoom;
      renderer.cam.y = drag.camY - dy / renderer.cam.zoom;
      renderer.clampCamera();
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved) {
      if (e.button === 2) ctrl.setBuild(null);
      else if (e.button === 0 && !painting()) handleClick(targets, e.clientX, e.clientY);
    }
    drag = null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('pointerleave', () => (renderer.hover = null));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const before = renderer.screenToWorld(e.clientX, e.clientY);
      renderer.cam.zoom = Math.max(0.6, Math.min(3, renderer.cam.zoom * Math.exp(-e.deltaY * 0.0015)));
      const after = renderer.screenToWorld(e.clientX, e.clientY);
      renderer.cam.x += before.x - after.x;
      renderer.cam.y += before.y - after.y;
      renderer.clampCamera();
    },
    { passive: false },
  );
}

function setupKeyboard({ game, renderer, ctrl, hud, pause, speed, blocked, modalKeys }: InputTargets) {
  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || blocked() || document.getElementById('title-screen')) return;
    // a menu that just closed on this Escape has handled it
    if (e.key === 'Escape' && e.defaultPrevented) return;
    if (pause.paused) {
      keys.add(e.key.toLowerCase());
      if (e.key === 'Escape') pause.toggle();
      return;
    }
    const modal = modalKeys[e.key.toLowerCase()];
    if (modal) {
      if (modal.isOpen()) modal.close();
      else modal.open();
      return;
    }
    if (hud.tradeOpen || Object.values(modalKeys).some((m) => m?.isOpen())) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'escape') escape();
    else if (k === 'r') ctrl.setBuild(ctrl.buildType === 'road' ? null : 'road');
    else if (k === 'x') ctrl.setBuild(ctrl.buildType === 'demolish' ? null : 'demolish');
    else if (k === 'z') ctrl.undoBuild();
    else if (k === 'f') speed.next();
    else if (k === 'h') ctrl.showMoods(!ctrl.moodView);
    else if (k === 'p' && ctrl.selected && game.togglePause(ctrl.selected)) audio.play('click');
    const n = parseInt(k, 10);
    if (n >= 1 && n <= 9) {
      const id = BUILD_ORDER[n - 1];
      ctrl.setBuild(ctrl.buildType === id ? null : id);
    }
  });
  /** Escape first drops the tool in hand or the selection, then leaves the happiness view; with nothing to drop it pauses. */
  function escape() {
    if (hud.rivalOpen || hud.warOpen) {
      hud.showRival(null);
      if (hud.warOpen) hud.toggleWar();
      return;
    }
    if (!ctrl.buildType && !ctrl.selected) {
      if (ctrl.moodView) ctrl.showMoods(false);
      else pause.toggle();
      return;
    }
    ctrl.setBuild(null);
    ctrl.select(null);
  }
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  function panWithKeys(dt: number) {
    const speed = 600 / renderer.cam.zoom;
    let dx = 0;
    let dy = 0;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (!dx && !dy) return;
    renderer.cam.x += dx * speed * dt;
    renderer.cam.y += dy * speed * dt;
    renderer.clampCamera();
  }
  return { pan: panWithKeys };
}

function handleClick({ game, renderer, ctrl, hud }: InputTargets, sx: number, sy: number) {
  const tool = ctrl.buildType;
  if (tool && tool !== 'road' && tool !== 'demolish') {
    const t = renderer.pickTile(sx, sy);
    if (game.place(tool, t.x, t.y)) {
      renderer.popBuilding(game.buildingAt(t.x, t.y)!);
      renderer.addParticle(t.x, t.y, '', 'demolish');
      audio.play('build');
    }
    return;
  }
  const t = renderer.pick(sx, sy);
  const b = game.buildingAt(t.x, t.y);
  // The first click on a building selects it; each further one works it by hand.
  if (b && b === ctrl.selected) return showHandwork(renderer, b.x, b.y, game.hands.work(b));
  if (b) return ctrl.select(b);
  const rival = game.rivals.landAt(t.x, t.y);
  if (rival) {
    ctrl.select(null);
    hud.showRival(rival);
    audio.play('click');
    return;
  }
  if (showHandwork(renderer, t.x, t.y, game.hands.gather(t.x, t.y))) return;
  ctrl.select(null);
  hud.showRival(null);
}

const HANDWORK_SOUNDS: Partial<Record<ResourceId, Sfx>> = { wood: 'chop', stone: 'stone', ore: 'stone', figs: 'rustle' };

function showHandwork(renderer: Renderer, x: number, y: number, got: Handwork | null): boolean {
  if (!got) return false;
  // a quick click in a building makes a small fraction of a good
  renderer.addParticle(x, y, `+${Number(got.amount.toFixed(2))}`, got.res);
  renderer.wobbleTile(x, y);
  audio.play(HANDWORK_SOUNDS[got.res] ?? 'click');
  return true;
}
