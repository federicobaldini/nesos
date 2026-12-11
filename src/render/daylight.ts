// Day and night cycle: a purely cosmetic clock shared by the renderer and the music.

export type DayMode = 'cycle' | 'day' | 'afternoon' | 'night' | 'dawn';

export const DAY_MODES: { id: DayMode; name: string }[] = [
  { id: 'cycle', name: 'Day and night cycle' },
  { id: 'day', name: 'Always day' },
  { id: 'afternoon', name: 'Always afternoon' },
  { id: 'night', name: 'Always night' },
  { id: 'dawn', name: 'Always dawn' },
];

/** Seconds for a full day, from morning back to morning. */
const DAY_LENGTH = 720;

export interface Light {
  /** Colour multiplied over the whole scene (rgb 0-255). */
  tint: [number, number, number];
  /** Warm or cool glow added on top, as rgba. */
  wash: [number, number, number, number];
  /** Strength of the sun gleam in the top corner (0-1). */
  sun: number;
  /** How lit lamps, windows and fires are (0-1). */
  lamps: number;
  /** How dark it is, for stars and music (0-1). */
  night: number;
}

// Keyframes along the day (0 = morning). The night is shorter than the day.
const KEYS: { at: number; l: Light }[] = [
  { at: 0.0, l: { tint: [255, 255, 255], wash: [255, 214, 150, 0], sun: 1, lamps: 0, night: 0 } },
  { at: 0.42, l: { tint: [255, 255, 255], wash: [255, 214, 150, 0], sun: 1, lamps: 0, night: 0 } },
  { at: 0.55, l: { tint: [255, 236, 205], wash: [255, 170, 90, 0.08], sun: 1.6, lamps: 0, night: 0 } },
  { at: 0.62, l: { tint: [236, 176, 168], wash: [255, 120, 80, 0.1], sun: 1.2, lamps: 0.6, night: 0.35 } },
  { at: 0.68, l: { tint: [120, 140, 205], wash: [40, 60, 140, 0.06], sun: 0, lamps: 1, night: 1 } },
  { at: 0.84, l: { tint: [120, 140, 205], wash: [40, 60, 140, 0.06], sun: 0, lamps: 1, night: 1 } },
  { at: 0.91, l: { tint: [225, 190, 215], wash: [255, 160, 170, 0.1], sun: 0.6, lamps: 0.5, night: 0.3 } },
  { at: 0.96, l: { tint: [255, 245, 235], wash: [255, 200, 160, 0.04], sun: 0.9, lamps: 0, night: 0 } },
  { at: 1.0, l: { tint: [255, 255, 255], wash: [255, 214, 150, 0], sun: 1, lamps: 0, night: 0 } },
];

const FIXED: Record<Exclude<DayMode, 'cycle'>, number> = { day: 0.2, afternoon: 0.55, night: 0.76, dawn: 0.91 };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);

class Daylight {
  mode: DayMode = 'cycle';
  /** Position in the day, 0-1. */
  time = 0.05;

  constructor() {
    const saved = localStorage.getItem('nesos-daylight') as DayMode | null;
    if (saved && DAY_MODES.some((m) => m.id === saved)) this.mode = saved;
  }

  setMode(m: DayMode) {
    this.mode = m;
    localStorage.setItem('nesos-daylight', m);
  }

  advance(dt: number) {
    this.time = (this.time + dt / DAY_LENGTH) % 1;
  }

  /** Current position in the day, honouring a fixed time of day. */
  get phase() {
    return this.mode === 'cycle' ? this.time : FIXED[this.mode];
  }

  sample(): Light {
    const p = this.phase;
    let i = 0;
    while (KEYS[i + 1].at < p) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const k = smooth((p - a.at) / (b.at - a.at || 1));
    const mix = <T extends number[]>(x: T, y: T) => x.map((v, j) => lerp(v, y[j], k)) as T;
    return {
      tint: mix(a.l.tint, b.l.tint),
      wash: mix(a.l.wash, b.l.wash),
      sun: lerp(a.l.sun, b.l.sun, k),
      lamps: lerp(a.l.lamps, b.l.lamps, k),
      night: lerp(a.l.night, b.l.night, k),
    };
  }
}

export const daylight = new Daylight();
