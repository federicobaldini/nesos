// Performance setting: render resolution and scrolling frame rate, traded against GPU and battery use.

export type QualityLevel = 'low' | 'medium' | 'high';

interface QualitySpec {
  id: QualityLevel;
  name: string;
  hint: string;
  /** Highest device-pixel ratio drawn at; screens below it draw at their own ratio. */
  maxRatio: number;
  /** Frames a second while the camera moves (a still scene always draws at 30). */
  movingFps: number;
}

export const QUALITY_LEVELS: QualitySpec[] = [
  { id: 'low', name: 'Low', hint: 'Lowest GPU and battery use. Softer picture, plainer scrolling.', maxRatio: 1, movingFps: 30 },
  { id: 'medium', name: 'Medium', hint: 'Nearly as sharp as High for about half the GPU work.', maxRatio: 1.5, movingFps: 60 },
  { id: 'high', name: 'High', hint: 'Full Retina sharpness. Uses the most GPU.', maxRatio: 2, movingFps: 60 },
];

const STORAGE_KEY = 'nesos-quality';
/** On a Retina screen 1.5x looks nearly as sharp as 2x for little more than half the pixels. */
const DEFAULT_LEVEL: QualityLevel = 'medium';

class Quality {
  level: QualityLevel = DEFAULT_LEVEL;

  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY) as QualityLevel | null;
    if (saved && QUALITY_LEVELS.some((q) => q.id === saved)) this.level = saved;
  }

  setLevel(l: QualityLevel) {
    this.level = l;
    localStorage.setItem(STORAGE_KEY, l);
  }

  get spec() {
    return QUALITY_LEVELS.find((q) => q.id === this.level)!;
  }

  /** Canvas pixels per screen point for this display. */
  ratio() {
    return Math.min(window.devicePixelRatio || 1, this.spec.maxRatio);
  }
}

export const quality = new Quality();
