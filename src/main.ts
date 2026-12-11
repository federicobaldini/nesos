import './styles/index.css';
import { BUILD_ORDER, STAGES, type ResourceId, type Tool } from './game/defs';
import type { Handwork } from './game/handwork';
import { Game } from './game/game';
import { parseSave, type Building, type GameEvent } from './game/types';
import { audio, type Sfx } from './audio/audio';
import { Renderer } from './render/renderer';
import { fmt } from './ui/dom';
import { Hud, type Controller } from './ui/hud';
import { daylight } from './render/daylight';
import { quality } from './render/quality';
import { downloadSave, readSaveFile } from './ui/backup';
import { fillStaticIcons, preferredMode, setupSettings, setupTitleScreen } from './ui/menus';
import { setupBoons } from './ui/boons';
import { setupTechTree } from './ui/tech';
import { setupPause } from './ui/pause';

const SAVE_KEY = 'isolotto-save-v2';
const MAX_OFFLINE_SECONDS = 2 * 60 * 60;

const save = parseSave(localStorage.getItem(SAVE_KEY) ?? '');
const game = new Game(save, preferredMode());
const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas, game);

const ctrl: Controller = {
  buildType: null,
  selected: null,
  setBuild(id: Tool | null) {
    this.buildType = id;
    renderer.ghost = id;
    if (id) {
      this.select(null);
      hud.revealTool(id);
    }
    canvas.classList.toggle('building', !!id);
    hud.update();
  },
  select(b: Building | null) {
    this.selected = b;
    renderer.selected = b;
    if (b) hud.showRival(null);
    hud.update();
  },
  openTech() {
    techTree.open();
  },
  openGods() {
    gods.open();
  },
  lookAt(x: number, y: number) {
    renderer.lookAt(x, y);
  },
  highlight: new Set(),
  reset() {
    if (!confirm('Start a new island? Your current progress will be lost.')) return;
    resetting = true;
    localStorage.removeItem(SAVE_KEY);
    location.reload();
  },
};

async function importSave(file: File) {
  const data = await readSaveFile(file);
  if (!data) {
    hud.toast('That file is not a Nesos save.', 'error');
    return;
  }
  if (!confirm('Load this backup? Your current island will be replaced.')) return;
  // a restored island resumes where it was: no offline earnings for the time the file sat on disk
  data.savedAt = Date.now();
  resetting = true;
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  location.reload();
}

renderer.highlight = ctrl.highlight;
const hud = new Hud(game, ctrl);

game.on((e) => {
  if (e.type === 'toast') {
    hud.toast(e.text, e.kind);
    if (e.kind === 'error' && !e.quiet) audio.play('error');
  } else if (e.type === 'stage') {
    audio.play('stage');
    renderer.onStageUp(e.from);
    if (ctrl.selected && !game.buildings.includes(ctrl.selected)) ctrl.select(null);
    hud.toast(`Your island is now a ${STAGES[e.to].name}! New land has risen from the sea.`, 'good');
  } else if (e.type === 'raid') onRaid(e);
});

function onRaid(e: Extract<GameEvent, { type: 'raid' }>) {
  if (e.what === 'sighted') audio.play('horn');
  if (e.what === 'landed') audio.play('charge');
  if (e.what !== 'burned' || e.x === undefined || e.y === undefined) return;
  audio.play('demolish');
  renderer.addParticle(e.x, e.y, '', 'demolish');
  if (ctrl.selected && !game.buildings.includes(ctrl.selected)) ctrl.select(null);
}

fillStaticIcons();
const settings = setupSettings({
  onReset: () => ctrl.reset(),
  onExport: () => downloadSave(game.toSave(), STAGES[game.stage].name),
  onImport: importSave,
  onQuality: () => {
    renderer.resize();
    camMovedAt = performance.now();
  },
});
const techTree = setupTechTree(game);
const gods = setupBoons(game);
/** Windows opened and closed with a key. */
const modalKeys: Partial<Record<string, typeof techTree>> = { t: techTree, g: gods };
const pause = setupPause(() => settings.open());

// ---------- offline progress ----------
let welcome: string | null = null;
/** Time away runs on only for an island alone at sea: rivals would have to be simulated through it too. */
if (save && game.mode === 'solo') {
  const elapsed = Math.min(MAX_OFFLINE_SECONDS, (Date.now() - save.savedAt) / 1000);
  if (elapsed > 10) {
    const before = game.res.gold;
    game.catchUp(elapsed);
    const earned = game.res.gold - before;
    welcome = `Welcome back! ${Math.round(elapsed / 60)} min passed${earned >= 1 ? `, your harbors earned ${fmt(earned)} drachmae` : ''}.`;
  }
}

setupTitleScreen({
  hasSave: !!save,
  onPlay() {
    if (welcome) hud.toast(welcome, 'good');
    else if (!save) {
      hud.toast('Click pines, marble rocks and fig trees to gather resources.');
      setTimeout(() => hud.toast('Build from the menu below, then link buildings to the Agora with roads (R).'), 2500);
      setTimeout(() => hud.toast('Earn drachmae with a Harbor: it trades the goods you choose in the Trade window.'), 5500);
    }
  },
  onNewIsland: () => ctrl.reset(),
  onMode(mode) {
    game.setMode(mode);
    showWar();
  },
});

/** No war without rivals. */
function showWar() {
  document.getElementById('btn-war')!.classList.toggle('hidden', !game.rivals.list.length);
}
showWar();

// ---------- saving ----------
let resetting = false;
const persist = () => {
  if (!resetting) localStorage.setItem(SAVE_KEY, JSON.stringify(game.toSave()));
};
setInterval(persist, 5000);
window.addEventListener('beforeunload', persist);
document.addEventListener('visibilitychange', () => document.hidden && persist());

// ---------- input ----------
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
    else if (e.button === 0 && !painting()) handleClick(e.clientX, e.clientY);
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

const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || settings.isOpen() || document.getElementById('title-screen')) return;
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
  if (techTree.isOpen() || gods.isOpen() || hud.tradeOpen) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === 'escape') escape();
  else if (k === 'r') ctrl.setBuild(ctrl.buildType === 'road' ? null : 'road');
  else if (k === 'x') ctrl.setBuild(ctrl.buildType === 'demolish' ? null : 'demolish');
  else if (k === 'p' && ctrl.selected && game.togglePause(ctrl.selected)) audio.play('click');
  const n = parseInt(k, 10);
  if (n >= 1 && n <= 9) {
    const id = BUILD_ORDER[n - 1];
    ctrl.setBuild(ctrl.buildType === id ? null : id);
  }
});
/** Escape first drops the tool in hand or the selection; with nothing to drop it pauses. */
function escape() {
  if (hud.rivalOpen || hud.warOpen) {
    hud.showRival(null);
    if (hud.warOpen) hud.toggleWar();
    return;
  }
  if (!ctrl.buildType && !ctrl.selected) {
    pause.toggle();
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

function handleClick(sx: number, sy: number) {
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
  if (b && b === ctrl.selected) return showHandwork(b.x, b.y, game.work(b));
  if (b) return ctrl.select(b);
  const rival = game.rivals.landAt(t.x, t.y);
  if (rival) {
    ctrl.select(null);
    hud.showRival(rival);
    audio.play('click');
    return;
  }
  if (showHandwork(t.x, t.y, game.gather(t.x, t.y))) return;
  ctrl.select(null);
  hud.showRival(null);
}

const HANDWORK_SOUNDS: Partial<Record<ResourceId, Sfx>> = { wood: 'chop', stone: 'stone', ore: 'stone', figs: 'rustle' };

function showHandwork(x: number, y: number, got: Handwork | null): boolean {
  if (!got) return false;
  renderer.addParticle(x, y, `+${got.amount}`, got.res);
  renderer.wobbleTile(x, y);
  audio.play(HANDWORK_SOUNDS[got.res] ?? 'click');
  return true;
}

// ---------- audio ----------
// Browsers only allow audio after a user gesture.
const unlockAudio = () => audio.start();
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('button')) audio.play('click');
});

// ---------- main loop ----------
/** A still scene looks the same at 30 frames a second, for half the CPU and GPU of 60 or more. */
const IDLE_FPS = 30;
/**
 * Scrolling judders at 30, so while the camera moves the performance setting may draw faster;
 * the higher rate holds this long after it stops, so brief pauses in a drag stay smooth.
 */
const MOVING_HOLD_MS = 400;
/** Screens refresh a little unevenly: accept a frame this many milliseconds early. */
const FRAME_SLACK_MS = 4;
/** The economy advances in fixed steps of this many seconds, not once per frame. */
const SIM_STEP = 0.1;
const MAX_FRAME_SECONDS = 0.25;
let last = performance.now();
let lastHud = 0;
let simTime = 0;
const lastCam = { x: NaN, y: NaN, zoom: NaN };
let camMovedAt = -Infinity;
/** Seconds of unpaused play, driving the animations so a pause freezes them in place. */
let animTime = 0;
// resizing clears the canvas: count it as a camera move so a paused scene is redrawn
window.addEventListener('resize', () => (camMovedAt = performance.now()));

function targetFps(now: number) {
  const { x, y, zoom } = renderer.cam;
  if (x !== lastCam.x || y !== lastCam.y || zoom !== lastCam.zoom) {
    Object.assign(lastCam, { x, y, zoom });
    camMovedAt = now;
  }
  return now - camMovedAt < MOVING_HOLD_MS ? quality.spec.movingFps : IDLE_FPS;
}

function frame(now: number) {
  requestAnimationFrame(frame);
  if (now - last < 1000 / targetFps(now) - FRAME_SLACK_MS) return;
  const dt = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000);
  last = now;
  panWithKeys(dt);
  if (pause.paused) {
    // the frozen scene only needs redrawing while the camera moves
    if (now - camMovedAt < MOVING_HOLD_MS) renderer.draw(animTime, simTime);
    return;
  }
  animTime += dt;
  for (simTime += dt; simTime >= SIM_STEP; simTime -= SIM_STEP) game.tick(SIM_STEP);
  daylight.advance(dt);
  audio.setNight(daylight.sample().night);
  audio.battle(game.raids.battles, dt);
  renderer.draw(animTime, simTime);
  if (now - lastHud > 100) {
    lastHud = now;
    hud.update();
    techTree.update();
    gods.update();
  }
}
requestAnimationFrame(frame);
