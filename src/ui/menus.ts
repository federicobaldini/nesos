// Title screen and settings modal.
import { audio } from '../audio/audio';
import { DEFAULT_MODE, DIFFICULTIES, GAME_MODES, type GameModeId } from '../game/defs';
import { difficulty } from '../game/difficulty';
import { DAY_MODES, daylight, type DayMode } from '../render/daylight';
import { QUALITY_LEVELS, quality } from '../render/quality';
import { $ } from './dom';
import { icon, type IconId } from './icons';

export interface MenuHandlers {
  hasSave: boolean;
  onPlay(): void;
  onNewIsland(): void;
  /** A new island's mode was picked on the title screen. */
  onMode(mode: GameModeId): void;
}

const MODE_KEY = 'nesos-mode';

/** The mode last picked for a new island. */
export function preferredMode(): GameModeId {
  const saved = localStorage.getItem(MODE_KEY);
  return GAME_MODES.find((m) => m.id === saved)?.id ?? DEFAULT_MODE;
}

/** Fill the static icons declared in index.html. */
export function fillStaticIcons() {
  $('btn-settings').innerHTML = icon('settings');
  $('btn-tech').innerHTML = icon('scroll');
  $('btn-gods').innerHTML = icon('sanctuary');
  $('btn-war').innerHTML = icon('shield');
  $('btn-trade').innerHTML = icon('harbor');
  document.querySelectorAll<HTMLElement>('.modal-head .x').forEach((b) => (b.innerHTML = icon('close')));
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon as IconId) + ' '));
}

export function setupTitleScreen(h: MenuHandlers) {
  const screen = $('title-screen');
  const play = screen.querySelector<HTMLButtonElement>('[data-action="play"]')!;
  const fresh = screen.querySelector<HTMLButtonElement>('[data-action="new"]')!;
  play.textContent = h.hasSave ? 'Continue' : 'Play';
  fresh.classList.toggle('hidden', !h.hasSave);
  play.addEventListener('click', () => {
    audio.start();
    screen.classList.add('out');
    setTimeout(() => screen.remove(), 600);
    h.onPlay();
  });
  fresh.addEventListener('click', () => h.onNewIsland());
  if (!h.hasSave) setupModePick(screen, h.onMode);
}

/** Solo / 1 / 2 / 3 rivals, for a new island only: a saved one keeps its own. */
function setupModePick(screen: HTMLElement, onMode: (mode: GameModeId) => void) {
  const pick = screen.querySelector<HTMLElement>('.mode-pick')!;
  const group = $('mode');
  const hint = $('mode-hint');
  let mode = preferredMode();
  group.innerHTML = GAME_MODES.map((m) => `<button type="button" role="radio" data-mode="${m.id}">${m.name}</button>`).join('');
  const show = () => {
    group.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === mode)));
    hint.textContent = GAME_MODES.find((m) => m.id === mode)!.hint;
  };
  group.addEventListener('click', (e) => {
    const picked = GAME_MODES.find((m) => m.id === (e.target as HTMLElement).closest<HTMLElement>('[data-mode]')?.dataset.mode);
    if (!picked || picked.id === mode) return;
    mode = picked.id;
    localStorage.setItem(MODE_KEY, mode);
    show();
    onMode(mode);
  });
  pick.classList.remove('hidden');
  show();
}

export interface SettingsHandlers {
  onReset(): void;
  onTutorial(): void;
  onExport(): void;
  onImport(file: File): void;
  onQuality(): void;
}

export function setupSettings(h: SettingsHandlers) {
  const modal = $('settings');
  const fileInput = $('import-file') as HTMLInputElement;
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file) h.onImport(file);
  });
  const music = $('vol-music') as HTMLInputElement;
  const sfx = $('vol-sfx') as HTMLInputElement;
  const day = $('day-mode') as HTMLSelectElement;
  day.innerHTML = DAY_MODES.map((m) => `<option value="${m.id}">${m.name}</option>`).join('');
  day.addEventListener('change', () => daylight.setMode(day.value as DayMode));
  const showQuality = setupQuality(h.onQuality);
  const showDifficulty = setupDifficulty();
  const open = () => {
    music.value = String(audio.musicVolume);
    sfx.value = String(audio.sfxVolume);
    day.value = daylight.mode;
    showQuality();
    showDifficulty();
    modal.classList.remove('hidden');
  };
  const close = () => modal.classList.add('hidden');
  $('btn-settings').addEventListener('click', open);
  music.addEventListener('input', () => {
    audio.setMusicVolume(+music.value);
    $('btn-music').innerHTML = icon(audio.musicVolume > 0 ? 'music' : 'musicOff');
  });
  sfx.addEventListener('input', () => audio.setSfxVolume(+sfx.value));
  sfx.addEventListener('change', () => audio.play('coin'));
  modal.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const a = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (target === modal || a === 'close') close();
    else if (a === 'reset') h.onReset();
    else if (a === 'tutorial') {
      close();
      h.onTutorial();
    }
    else if (a === 'export') h.onExport();
    else if (a === 'import') fileInput.click();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || modal.classList.contains('hidden')) return;
    e.preventDefault();
    close();
  });
  return { open, close, isOpen: () => !modal.classList.contains('hidden') };
}

/** Peaceful / Easy / Normal / Hard segmented control; returns a function that shows the current level. */
function setupDifficulty() {
  const group = $('difficulty');
  const hint = $('difficulty-hint');
  group.innerHTML = DIFFICULTIES.map((d) => `<button type="button" role="radio" data-level="${d.id}">${d.name}</button>`).join('');
  const show = () => {
    group.querySelectorAll<HTMLElement>('[data-level]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.level === difficulty.level)));
    hint.textContent = difficulty.spec.hint;
  };
  group.addEventListener('click', (e) => {
    const spec = DIFFICULTIES.find((d) => d.id === (e.target as HTMLElement).closest<HTMLElement>('[data-level]')?.dataset.level);
    if (!spec) return;
    difficulty.setLevel(spec.id);
    show();
  });
  return show;
}

/** Low / Medium / High segmented control; returns a function that shows the current level. */
function setupQuality(onChange: () => void) {
  const group = $('quality');
  const hint = $('quality-hint');
  group.innerHTML = QUALITY_LEVELS.map((q) => `<button type="button" role="radio" data-level="${q.id}">${q.name}</button>`).join('');
  const show = () => {
    group.querySelectorAll<HTMLElement>('[data-level]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.level === quality.level)));
    hint.textContent = quality.spec.hint;
  };
  group.addEventListener('click', (e) => {
    const level = (e.target as HTMLElement).closest<HTMLElement>('[data-level]')?.dataset.level;
    const spec = QUALITY_LEVELS.find((q) => q.id === level);
    if (!spec || spec.id === quality.level) return;
    quality.setLevel(spec.id);
    show();
    onChange();
  });
  return show;
}
