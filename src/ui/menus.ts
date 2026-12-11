// Title screen and settings modal.
import { audio } from '../audio/audio';
import { DAY_MODES, daylight, type DayMode } from '../render/daylight';
import { $ } from './dom';
import { icon, type IconId } from './icons';

export interface MenuHandlers {
  hasSave: boolean;
  onPlay(): void;
  onNewIsland(): void;
}

/** Fill the static icons declared in index.html. */
export function fillStaticIcons() {
  $('btn-settings').innerHTML = icon('settings');
  $('btn-tech').innerHTML = icon('scroll');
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
  onReset(): void;
  onExport(): void;
  onImport(file: File): void;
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
  const open = () => {
    music.value = String(audio.musicVolume);
    sfx.value = String(audio.sfxVolume);
    day.value = daylight.mode;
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
    else if (a === 'export') h.onExport();
    else if (a === 'import') fileInput.click();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) close();
  });
  return { open, close, isOpen: () => !modal.classList.contains('hidden') };
}

