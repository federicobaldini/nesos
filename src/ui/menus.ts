// Title screen and settings modal.
import { audio } from '../audio/audio';
import { ART_STYLES, setArtStyle, type ArtStyle } from '../render/art';

const $ = (id: string) => document.getElementById(id)!;

export interface MenuHandlers {
  hasSave: boolean;
  onPlay(): void;
  onNewIsland(): void;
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

export function setupSettings(onReset: () => void) {
  const modal = $('settings');
  const music = $('vol-music') as HTMLInputElement;
  const sfx = $('vol-sfx') as HTMLInputElement;
  const open = () => {
    music.value = String(audio.musicVolume);
    sfx.value = String(audio.sfxVolume);
    modal.classList.remove('hidden');
  };
  const close = () => modal.classList.add('hidden');
  $('btn-settings').addEventListener('click', open);
  music.addEventListener('input', () => {
    audio.setMusicVolume(+music.value);
    $('btn-music').textContent = audio.musicVolume > 0 ? '🎵' : '🔇';
  });
  sfx.addEventListener('input', () => audio.setSfxVolume(+sfx.value));
  sfx.addEventListener('change', () => audio.play('coin'));
  modal.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const a = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (target === modal || a === 'close') close();
    else if (a === 'reset') onReset();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) close();
  });
  return { open, close, isOpen: () => !modal.classList.contains('hidden') };
}

const STYLE_KEY = 'isolotto-style';

/** Art style picker: switches sprite rendering, canvas post-effects and the UI theme together. */
export function setupArtStyle(onChange: () => void) {
  const saved = localStorage.getItem(STYLE_KEY) as ArtStyle | null;
  const apply = (style: ArtStyle) => {
    setArtStyle(style);
    document.body.dataset.style = style;
    localStorage.setItem(STYLE_KEY, style);
    onChange();
  };
  const row = document.createElement('label');
  row.className = 'row';
  row.innerHTML = '🎨 Art style';
  const select = document.createElement('select');
  for (const s of ART_STYLES) select.add(new Option(s.name, s.id));
  select.value = ART_STYLES.some((s) => s.id === saved) ? saved! : 'diorama';
  select.addEventListener('change', () => apply(select.value as ArtStyle));
  row.appendChild(select);
  $('style-slot').appendChild(row);
  apply(select.value as ArtStyle);
}
