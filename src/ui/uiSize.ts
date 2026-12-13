// Interface size setting: the scale every panel is drawn at, kept within what the window has room for.

export type UiSizeId = 'small' | 'medium' | 'large';

export const UI_SIZES: { id: UiSizeId; name: string; scale: number; hint: string }[] = [
  { id: 'small', name: 'Small', scale: 0.65, hint: 'Compact panels, to see more of the island.' },
  { id: 'medium', name: 'Medium', scale: 0.7, hint: 'Balanced panels and text.' },
  { id: 'large', name: 'Large', scale: 0.9, hint: 'The largest panels and text.' },
];

const STORAGE_KEY = 'nesos-ui-size';
const DEFAULT_SIZE: UiSizeId = 'medium';
/** Interface pixels the side panels and the build menu need to stand side by side, and the left column from top to bottom. */
const ROOM = { width: 1270, height: 700 };
/** Windows opened over the game are mostly text: they shrink less than the panels around the map. */
const MODAL_SCALE = 0.85;
const MIN_SCALE = Math.min(...UI_SIZES.map((s) => s.scale));

class UiSize {
  size: UiSizeId = DEFAULT_SIZE;

  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY);
    this.size = UI_SIZES.find((s) => s.id === saved)?.id ?? DEFAULT_SIZE;
    this.apply();
    window.addEventListener('resize', () => this.apply());
  }

  setSize(size: UiSizeId) {
    this.size = size;
    localStorage.setItem(STORAGE_KEY, size);
    this.apply();
    // open drop-downs are placed for the old scale: they follow the window's size
    window.dispatchEvent(new Event('resize'));
  }

  private get spec() {
    return UI_SIZES.find((s) => s.id === this.size)!;
  }

  /** The largest scale this window has room for. */
  private get room() {
    return Math.max(MIN_SCALE, Math.min(window.innerWidth / ROOM.width, window.innerHeight / ROOM.height));
  }

  get hint() {
    return this.spec.scale > this.room ? 'As large as this window has room for.' : this.spec.hint;
  }

  private apply() {
    const { style } = document.documentElement;
    const scale = Math.min(this.spec.scale, this.room);
    style.setProperty('--ui-scale', String(scale));
    style.setProperty('--modal-scale', String(Math.max(scale, Math.min(MODAL_SCALE, this.room))));
  }
}

export const uiSize = new UiSize();
