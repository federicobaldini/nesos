import './styles/index.css';
import { STAGES, type Tool } from './game/defs';
import { Game } from './game/game';
import { islandCode } from './game/islandCode';
import { parseSave, type Building, type GameEvent } from './game/types';
import { audio } from './audio/audio';
import { setupInput } from './input';
import { Renderer } from './render/renderer';
import { fmt } from './ui/dom';
import { Hud, type Controller } from './ui/hud';
import { daylight } from './render/daylight';
import { quality } from './render/quality';
import { downloadSave, readSaveFile } from './ui/backup';
import { setupFeats } from './ui/feats';
import { preferredKind, preferredMode, setupIslandPick } from './ui/islandPick';
import { fillStaticIcons, setupSettings, setupTitleScreen } from './ui/menus';
import { setupBoons } from './ui/boons';
import { setupTechTree } from './ui/tech';
import { setupSpeed } from './ui/speed';
import { setupPause } from './ui/pause';
import { setupVictory } from './ui/victoryScreen';
import { Tutorial } from './ui/tutorial';

const SAVE_KEY = 'isolotto-save-v2';
const MAX_OFFLINE_SECONDS = 2 * 60 * 60;

const save = parseSave(localStorage.getItem(SAVE_KEY) ?? '');
const game = new Game(save, preferredMode(), preferredKind());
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
  markTile(tile) {
    renderer.marked = tile;
  },
  undoBuild() {
    const b = game.undo.undo();
    if (!b) return;
    if (b === this.selected) this.select(null);
    renderer.addParticle(b.x, b.y, '', 'undo');
    audio.play('demolish');
    hud.update();
  },
  highlight: new Set(),
  moodView: false,
  showMoods(on) {
    this.moodView = on;
    renderer.moodView = on;
    if (on) this.highlight.clear();
    hud.update();
  },
  reset() {
    if (!confirm('Start a new island? Your current progress will be lost.')) return;
    resetting = true;
    localStorage.removeItem(SAVE_KEY);
    Tutorial.reset();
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
  } else if (e.type === 'wonder') {
    audio.play('stage');
    renderer.popBuilding(e.building);
  } else if (e.type === 'victory') {
    audio.play('victory');
    speed.reset();
    // the window stops the game: show the panels as they are now, and the island in its own colours
    ctrl.showMoods(false);
    victory.show(e.record);
  } else if (e.type === 'feat') {
    audio.play('coin');
  } else if (e.type === 'feast') {
    if (e.what === 'begun') audio.play('feast');
  } else if (e.type === 'request') {
    if (e.what === 'asked') audio.play('rustle');
  } else if (e.type === 'raid') onRaid(e);
});

function onRaid(e: Extract<GameEvent, { type: 'raid' }>) {
  if (e.what === 'sighted') speed.reset();
  if (e.what === 'sighted' || e.what === 'departed') audio.play('horn');
  if (e.what === 'landed') audio.play('charge');
  if (e.what !== 'burned' || e.x === undefined || e.y === undefined) return;
  audio.play('demolish');
  renderer.addParticle(e.x, e.y, '', 'demolish');
  if (ctrl.selected && !game.buildings.includes(ctrl.selected)) ctrl.select(null);
}

fillStaticIcons();
const settings = setupSettings({
  islandCode: () => islandCode(game),
  onReset: () => ctrl.reset(),
  onTutorial: () => hud.restartTutorial(),
  onExport: () => downloadSave(game.toSave(), STAGES[game.stage].name),
  onImport: importSave,
  onQuality: () => {
    renderer.resize();
    camMovedAt = performance.now();
  },
});
const techTree = setupTechTree(game);
const gods = setupBoons(game);
const feats = setupFeats(game);
const pause = setupPause(() => settings.open());
const speed = setupSpeed();
const victory = setupVictory(game, { picture: () => renderer.portrait(), onNewIsland: () => ctrl.reset() });
const input = setupInput({ canvas, game, renderer, ctrl, hud, pause, speed, blocked: () => settings.isOpen() || victory.isOpen() || feats.isOpen(), modalKeys: { t: techTree, g: gods } });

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
  },
  onNewIsland: () => ctrl.reset(),
});
if (!save) {
  setupIslandPick(game, {
    onMode(mode) {
      game.setMode(mode);
      showWar();
    },
    onIsland({ seed, kind }) {
      game.settle(seed, kind);
      renderer.onNewLand();
    },
  });
}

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
/** Seconds of unpaused play, driving the sea, the cursor and the badges so a pause freezes them in place. */
let animTime = 0;
/** The same at the game's speed, driving people, buildings and boats: the island visibly lives faster at 2x and 3x. */
let islandTime = 0;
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
  input.pan(dt);
  if (pause.paused || victory.isOpen()) {
    // the frozen scene only needs redrawing while the camera moves
    if (now - camMovedAt < MOVING_HOLD_MS) renderer.draw(animTime, islandTime, simTime);
    return;
  }
  animTime += dt;
  islandTime += dt * speed.value;
  game.undo.tick(dt);
  for (simTime += dt * speed.value; simTime >= SIM_STEP; simTime -= SIM_STEP) game.tick(SIM_STEP);
  daylight.advance(dt);
  audio.setNight(daylight.sample().night);
  audio.battle(game.raids.battles, dt);
  renderer.draw(animTime, islandTime, simTime);
  if (now - lastHud > 100) {
    lastHud = now;
    hud.update();
    techTree.update();
    gods.update();
    feats.update();
  }
}
requestAnimationFrame(frame);
