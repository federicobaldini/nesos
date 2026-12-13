// Pictures of the buildings as they stand on the map, painted once and kept as still images for the interface.
import { BUILDINGS, type BuildingId } from '../game/defs';
import { drawBuilding } from './art/buildings';
import { BUILDING_BOX, TEMPLE_BOX, paintedBounds } from './sprites';
import { iso } from './view';

/** Pixels per world pixel: sharp at the largest interface size on a dense screen. */
const SCALE = 2;

const pictures = new Map<BuildingId, string>();

/** A building's picture, trimmed to what is drawn, as an image address. */
export function buildingPicture(type: BuildingId): string {
  let url = pictures.get(type);
  if (!url) pictures.set(type, (url = paint(type)));
  return url;
}

function paint(type: BuildingId) {
  const { left, right, up, down } = BUILDINGS[type].size ? TEMPLE_BOX : BUILDING_BOX;
  const canvas = document.createElement('canvas');
  canvas.width = (left + right) * SCALE;
  canvas.height = (up + down) * SCALE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.setTransform(SCALE, 0, 0, SCALE, left * SCALE, up * SCALE);
  // a harbor without its ship is just a hut
  const water = type === 'harbor' ? iso(1, 0) : undefined;
  // not at work: rising smoke would take up most of the picture
  drawBuilding(ctx, type, 0, 0, 0, { stage: 0, working: false, variant: 0, water });
  const b = paintedBounds(ctx.getImageData(0, 0, canvas.width, canvas.height));
  if (!b) return '';
  const art = ctx.getImageData(b.x, b.y, b.w, b.h);
  canvas.width = b.w;
  canvas.height = b.h;
  ctx.putImageData(art, 0, 0);
  return imageAddress(canvas);
}

/** A short address for a canvas's picture: its bytes stay out of the script's memory, where a data address would keep them as text. */
function imageAddress(canvas: HTMLCanvasElement) {
  const [, data] = canvas.toDataURL().split(',');
  return URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/png' }));
}
