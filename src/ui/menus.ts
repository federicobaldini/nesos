// Title screen and settings modal.
import { audio } from '../audio/audio';
import { DIFFICULTIES } from '../game/defs';
import { difficulty } from '../game/difficulty';
import { DAY_MODES, daylight, type DayMode } from '../render/daylight';
import { QUALITY_LEVELS, quality } from '../render/quality';
import { $ } from './dom';
import { bareIcon, icon, type IconId } from './icons';
import { setupSegmented } from './segmented';
import { UI_SIZES, uiSize } from './uiSize';

export interface MenuHandlers {
  hasSave: boolean;
  onPlay(): void;
  onNewIsland(): void;
}

/** Fill the static icons declared in index.html. */
export function fillStaticIcons() {
  $('btn-settings').innerHTML = icon('settings');
  $('btn-tech').innerHTML = icon('scroll');
  $('btn-gods').innerHTML = bareIcon('sanctuary');
  $('btn-feats').innerHTML = icon('star');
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
}

export interface SettingsHandlers {
  /** The code of the island being played, to share. */
  islandCode(): string;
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
    $('my-island').textContent = h.islandCode();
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
    else if (a === 'copy-code') void navigator.clipboard.writeText(h.islandCode()).then(() => ($('copy-code').textContent = 'Copied'));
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
