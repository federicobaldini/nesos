// Difficulty setting: how fast the rival islands grow and how hard their raiders strike. Kept with the other settings, not in the save.
import { DEFAULT_DIFFICULTY, DIFFICULTIES, type DifficultyId } from './defs';

const STORAGE_KEY = 'nesos-difficulty';

/** localStorage, when there is one (the performance scenarios build saves outside a browser). */
const storage = () => (typeof localStorage === 'undefined' ? null : localStorage);

class Difficulty {
  level: DifficultyId = DEFAULT_DIFFICULTY;

  constructor() {
    const saved = storage()?.getItem(STORAGE_KEY);
    if (saved && DIFFICULTIES.some((d) => d.id === saved)) this.level = saved as DifficultyId;
  }

  setLevel(l: DifficultyId) {
    this.level = l;
    storage()?.setItem(STORAGE_KEY, l);
  }

  get spec() {
    return DIFFICULTIES.find((d) => d.id === this.level)!;
  }
}

export const difficulty = new Difficulty();
