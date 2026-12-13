// Title screen and settings modal.
import { audio } from '../audio/audio';
import { DEFAULT_MODE, DIFFICULTIES, GAME_MODES, type GameModeId } from '../game/defs';
import { difficulty } from '../game/difficulty';
import { DAY_MODES, daylight, type DayMode } from '../render/daylight';
import { QUALITY_LEVELS, quality } from '../render/quality';
import { $ } from './dom';
import { bareIcon, icon, type IconId } from './icons';
import { UI_SIZES, uiSize } from './uiSize';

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
  $('btn-gods').innerHTML = bareIcon('sanctuary');
  $('btn-war').innerHTML = icon('shield');
  $('btn-trade').innerHTML = bareIcon('harbor');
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
  const segmented = [
    setupSegmented('difficulty', {
      options: DIFFICULTIES,
      current: () => difficulty.level,
      hint: () => difficulty.spec.hint,
      pick: (id) => difficulty.setLevel(id),
    }),
    setupSegmented('ui-size', { options: UI_SIZES, current: () => uiSize.size, hint: () => uiSize.hint, pick: (id) => uiSize.setSize(id) }),
    setupSegmented('quality', {
      options: QUALITY_LEVELS,
      current: () => quality.level,
      hint: () => quality.spec.hint,
      pick: (id) => {
        quality.setLevel(id);
        h.onQuality();
      },
    }),
  ];
  const open = () => {
    music.value = String(audio.musicVolume);
    sfx.value = String(audio.sfxVolume);
    day.value = daylight.mode;
    segmented.forEach((show) => show());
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

interface Segmented<Id extends string> {
  options: { id: Id; name: string }[];
  current(): Id;
  hint(): string;
  pick(id: Id): void;
}

/** A row of buttons picking one option, with a hint below (`#id` and `#id-hint`); returns a function that shows the current one. */
function setupSegmented<Id extends string>(id: string, { options, current, hint, pick }: Segmented<Id>) {
  const group = $(id);
  const hintEl = $(`${id}-hint`);
  group.innerHTML = options.map((o) => `<button type="button" role="radio" data-level="${o.id}">${o.name}</button>`).join('');
  const show = () => {
    group.querySelectorAll<HTMLElement>('[data-level]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.level === current())));
    hintEl.textContent = hint();
  };
  group.addEventListener('click', (e) => {
    const level = (e.target as HTMLElement).closest<HTMLElement>('[data-level]')?.dataset.level;
    const option = options.find((o) => o.id === level);
    if (!option || option.id === current()) return;
    pick(option.id);
    show();
  });
  return show;
}
