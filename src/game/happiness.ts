// How happy the people in the cottages are: ornaments, temples and other pleasant neighbours cheer them, smoky workshops annoy them.
import { BUILDINGS, HAPPINESS, type BuildingId } from './defs';
import type { Town } from './town';
import type { Building } from './types';
import { isFinished } from './wonder';

/** What one kind of building adds to the happiness of a cottage in its reach, in percent. */
export interface MoodSource {
  type: BuildingId;
  amount: number;
}

/** Whether a building's mood is felt around it: an ornament's always, the others' only while they are at work, the Great Temple's once it is finished. */
export const isFelt = (b: Building) => !!BUILDINGS[b.type].mood && (!!BUILDINGS[b.type].decor || (b.wonder ? isFinished(b) : b.status === 'ok'));

const reaches = (type: BuildingId, dx: number, dy: number) => Math.hypot(dx, dy) <= BUILDINGS[type].mood!.radius;

/** The kinds of building a tile feels, each counted once however many stand near: variety pleases, repetition does not. */
export function moodSources(town: Town, x: number, y: number): MoodSource[] {
  return sourcesAt(town.buildings.filter(isFelt), x, y);
}

function sourcesAt(felt: Building[], x: number, y: number) {
  const kinds = new Set<BuildingId>();
  for (const b of felt) if (!kinds.has(b.type) && reaches(b.type, b.x - x, b.y - y)) kinds.add(b.type);
  return [...kinds].map((type): MoodSource => ({ type, amount: BUILDINGS[type].mood!.amount }));
}

/** Happiness (0-1) of a cottage that feels these kinds of building. */
export function happinessOf(town: Town, sources: MoodSource[]) {
  if (town.feasting) return 1;
  const sum = sources.reduce((n, s) => n + s.amount, town.cheer + town.bonuses.mood);
  return Math.max(0, Math.min(town.bonuses.moodCap, sum)) / 100;
}

/** Every cottage with its own happiness (0-1). */
export function cottageMoods(town: Town): { home: Building; value: number }[] {
  const felt = town.buildings.filter(isFelt);
  return town.buildings.filter((b) => b.type === 'house').map((home) => ({ home, value: happinessOf(town, sourcesAt(felt, home.x, home.y)) }));
}

/** Cottages a building of a type would reach from (x, y). */
export function cottagesInReach(town: Town, type: BuildingId, x: number, y: number) {
  return town.buildings.filter((b) => b.type === 'house' && reaches(type, b.x - x, b.y - y));
}

/** A town's happiness, worked out again every so often: what it depends on changes slowly. */
export class Happiness {
  /** Average over the linked cottages (0-1). */
  value = 0;
  private wait = 0;

  constructor(private town: Town) {}

  tick(dt: number) {
    if ((this.wait -= dt) > 0) return;
    this.wait = HAPPINESS.refresh;
    const linked = cottageMoods(this.town).filter((m) => m.home.status !== 'noRoad');
    this.value = linked.length ? linked.reduce((n, m) => n + m.value, 0) / linked.length : 0;
  }

  /** How much faster the population grows. */
  get growthMult() {
    return 1 + HAPPINESS.growthBonus * this.value;
  }
}
