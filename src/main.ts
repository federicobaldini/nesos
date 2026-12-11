import './style.css';
import { BUILD_ORDER, NODES, RESOURCES, STAGES, type BuildingId } from './game/defs';
import { Game, type Building, type SaveData } from './game/game';
import { Renderer } from './render/renderer';
import { Hud, fmt, type Controller } from './ui/hud';

const SAVE_KEY = 'island-demo-save-v1';
const MAX_OFFLINE_SECONDS = 2 * 60 * 60;

function loadSave(): SaveData | undefined {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return undefined;
    const data = JSON.parse(raw) as SaveData;
    return data.version === 1 ? data : undefined;
  } catch {
    return undefined;
  }
}

const save = loadSave();
const game = new Game(save);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas, game);

const ctrl: Controller = {
  buildType: null,
  selected: null,
  setBuild(id: BuildingId | null) {
    this.buildType = id;
    renderer.ghost = id;
    if (id) this.select(null);
    canvas.classList.toggle('building', !!id);
    hud.update();
  },
  select(b: Building | null) {
    this.selected = b;
    renderer.selected = b;
    hud.update();
  },
  reset() {
    if (!confirm('Start a new island? Your current progress will be lost.')) return;
    resetting = true;
    localStorage.removeItem(SAVE_KEY);
    location.reload();
  },
};

const hud = new Hud(game, ctrl);

game.on((e) => {
  if (e.type === 'toast') hud.toast(e.text, e.kind);
  else if (e.type === 'stage') {
    renderer.onStageUp(e.from);
    if (ctrl.selected && !game.buildings.includes(ctrl.selected)) ctrl.select(null);
    hud.toast(`🎉 Your island is now a ${STAGES[e.to].name}! New land has risen from the sea.`, 'good');
  }
});

// ---------- offline progress ----------
if (save) {
  const elapsed = Math.min(MAX_OFFLINE_SECONDS, (Date.now() - save.savedAt) / 1000);
  if (elapsed > 10) {
    const before = game.res.gold;
    for (let s = 0; s < elapsed; s++) game.tick(1);
    const earned = game.res.gold - before;
    hud.toast(
      `Welcome back! ${Math.round(elapsed / 60)} min passed${earned >= 1 ? `, your docks earned 🪙${fmt(earned)}` : ''}.`,
      'good',
    );
  }
} else {
  hud.toast('Click trees 🌳, rocks 🪨 and bushes 🫐 to gather resources.');
  setTimeout(() => hud.toast('Then build from the menu below to automate your island.'), 2500);
}

// ---------- saving ----------
let resetting = false;
const persist = () => {
  if (!resetting) localStorage.setItem(SAVE_KEY, JSON.stringify(game.toSave()));
};
setInterval(persist, 5000);
window.addEventListener('beforeunload', persist);
document.addEventListener('visibilitychange', () => document.hidden && persist());

// ---------- input ----------
let drag: { x: number; y: number; camX: number; camY: number; moved: boolean } | null = null;

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    ctrl.setBuild(null);
    return;
  }
  drag = { x: e.clientX, y: e.clientY, camX: renderer.cam.x, camY: renderer.cam.y, moved: false };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  renderer.hover = ctrl.buildType ? renderer.pickTile(e.clientX, e.clientY) : renderer.pick(e.clientX, e.clientY);
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 6) {
    drag.moved = true;
    canvas.classList.add('dragging');
  }
  if (drag.moved) {
    renderer.cam.x = drag.camX - dx / renderer.cam.zoom;
    renderer.cam.y = drag.camY - dy / renderer.cam.zoom;
    renderer.clampCamera();
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (drag && !drag.moved) handleClick(e.clientX, e.clientY);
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

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    ctrl.setBuild(null);
    ctrl.select(null);
  }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= BUILD_ORDER.length) {
    const id = BUILD_ORDER[n - 1];
    ctrl.setBuild(ctrl.buildType === id ? null : id);
  }
});

function handleClick(sx: number, sy: number) {
  if (ctrl.buildType) {
    const t = renderer.pickTile(sx, sy);
    if (game.place(ctrl.buildType, t.x, t.y)) {
      renderer.popBuilding(game.buildingAt(t.x, t.y)!);
      renderer.addParticle(t.x, t.y, '🔨');
    }
    return;
  }
  const t = renderer.pick(sx, sy);
  const b = game.buildingAt(t.x, t.y);
  if (b) {
    ctrl.select(b);
    return;
  }
  const node = game.tileAt(t.x, t.y)?.node;
  const got = game.gather(t.x, t.y);
  if (got && node) {
    renderer.addParticle(t.x, t.y, `+${got.amount} ${RESOURCES[NODES[node].gives].icon}`);
    renderer.wobbleTile(t.x, t.y);
    return;
  }
  ctrl.select(null);
}

// ---------- main loop ----------
let last = performance.now();
let lastHud = 0;
function frame(now: number) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  game.tick(dt);
  renderer.draw(now / 1000);
  if (now - lastHud > 100) {
    lastHud = now;
    hud.update();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
