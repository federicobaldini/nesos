// Building sprites: dispatches each building type to its drawing function.
import type { BuildingId } from '../../game/defs';
import { type Ctx } from './primitives';
import { CIVIC_ART } from './civic';
import { WORK_ART } from './workshops';

export interface BuildingArtOpts {
  stage: number;
  working: boolean;
  /** Stable per-building variation. */
  variant: number;
  /** Screen-space offset toward water (coastal buildings). */
  water?: { x: number; y: number };
}

export type BuildingArt = (ctx: Ctx, x: number, y: number, t: number, o: BuildingArtOpts) => void;

const ART: Partial<Record<BuildingId, BuildingArt>> = { ...CIVIC_ART, ...WORK_ART };

export function drawBuilding(ctx: Ctx, type: BuildingId, x: number, y: number, t: number, o: BuildingArtOpts) {
  ART[type]?.(ctx, x, y, t, o);
}
