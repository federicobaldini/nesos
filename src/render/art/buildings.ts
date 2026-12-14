// Building sprites: dispatches each building type to its drawing function.
import type { BuildingId } from '../../game/defs';
import { type Ctx } from './primitives';
import { CIVIC_ART } from './civic';
import { HOUSE_LOOKS } from './houses';
import { PUBLIC_ART } from './publicWorks';
import { GATHERING_ART } from './gathering';
import { WORK_ART } from './workshops';
import { HOUSEHOLD_ART } from './household';
import { PRESS_ART } from './presses';
import { FOUNDRY_ART } from './foundry';
import { DECOR_ART } from './decor';
import { GARDEN_ART } from './gardens';
import { GREAT_TEMPLE_ART } from './greatTemple';
import { LEISURE_ART } from './leisure';

export interface BuildingArtOpts {
  stage: number;
  working: boolean;
  /** Stable per-building variation. */
  variant: number;
  /** Screen-space offset toward water (coastal buildings). */
  water?: { x: number; y: number };
  /** Finished phases of the Great Temple; the whole temple when left out. */
  phase?: number;
}

export type BuildingArt = (ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) => void;

const ART: Partial<Record<BuildingId, BuildingArt>> = { ...CIVIC_ART, ...PUBLIC_ART, ...GATHERING_ART, ...WORK_ART, ...HOUSEHOLD_ART, ...PRESS_ART, ...FOUNDRY_ART, ...DECOR_ART, ...GARDEN_ART, ...LEISURE_ART, ...GREAT_TEMPLE_ART };

/** Art that moves every frame and is (nearly) the only one of its kind on screen. */
const ALWAYS_MOVING = new Set<BuildingId>(['hall']);
/** Art that moves only while the building works: tools, smoke, swaying crops, pupils. */
const MOVING_WHILE_WORKING = new Set<BuildingId>([
  'quarry',
  'garden',
  'orchard',
  'mill',
  'olivegrove',
  'vineyard',
  'fold',
  'oilpress',
  'sawmill',
  'kiln',
  'mine',
  'papermaker',
  'foundry',
  'school',
  'academy',
  'baths',
  'lighthouse',
  'fountain',
  'barracks',
  'sanctuary',
]);
/**
 * Times a second moving art is repainted. Smoke, crops and slow tools look the same at 15 and
 * each repaint costs GPU time; quick regular strokes (the saw) stutter below 30.
 */
const ANIM_FPS = 15;
const FAST_ANIM_FPS = 30;
const FAST_MOVING = new Set<BuildingId>(['sawmill']);

export function artFps(type: BuildingId) {
  return FAST_MOVING.has(type) ? FAST_ANIM_FPS : ANIM_FPS;
}

/** How many looks a type has (its art varies with variant % LOOKS); types not listed have one. */
const LOOKS: Partial<Record<BuildingId, number>> = { house: HOUSE_LOOKS, orchard: 2, vineyard: 2, fold: 2, weaver: 2, cypresses: 4 };

/**
 * How a building's art can be cached: 'still' never changes, 'shared' moves in step with every
 * building of its kind (the animation depends only on the clock), 'own' is drawn each time.
 */
export function artMotion(type: BuildingId, o: BuildingArtOpts): 'still' | 'shared' | 'own' {
  if (ALWAYS_MOVING.has(type)) return 'own';
  // with `water` a ship rocks at its mooring
  return o.water || (o.working && MOVING_WHILE_WORKING.has(type)) ? 'shared' : 'still';
}

/** Identifies a building's look: equal keys draw identical pixels at the same time. */
export function artKey(type: BuildingId, o: BuildingArtOpts) {
  const mooring = o.water ? `|${o.water.x},${o.water.y}` : '';
  return `${type}|${o.stage}|${o.working}|${o.variant % (LOOKS[type] ?? 1)}${mooring}${o.phase === undefined ? '' : `|${o.phase}`}`;
}

export function drawBuilding(ctx: Ctx, type: BuildingId, x: number, y: number, t: number, o: BuildingArtOpts) {
  ART[type]?.(ctx, x, y, t, o);
}
