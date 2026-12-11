// Sprite caches: art is painted once into small canvases and stamped wherever it appears, instead of redrawn shape by shape.
import { drawFallen, drawHoplite, drawPerson, drawRaider, personPose, soldierPose, type SoldierAction } from './art/people';
import type { Ctx } from './art/primitives';

/** Sprites are painted at zoom steps of a quarter octave, so zooming with the wheel keeps reusing them. */
const STEPS_PER_OCTAVE = 4;
/** Moving building art is repainted this many times a second: as often as the scene is drawn while idle. */
const ANIM_FPS = 15;
/** Room around the anchor where a sprite may draw, in world pixels; each sprite is trimmed to what was painted. */
interface PaintBox {
  left: number;
  right: number;
  up: number;
  down: number;
}
export const BUILDING_BOX: PaintBox = { left: 64, right: 64, up: 128, down: 40 };
/** Moving art is not trimmed (it changes every frame), so its box is kept tight. */
const MOVING_BOX: PaintBox = { left: 56, right: 56, up: 100, down: 36 };
const PERSON_BOX: PaintBox = { left: 8, right: 8, up: 18, down: 4 };
/** Room for the hoplite's shield on the left and his spear raised on the right. */
const HOPLITE_BOX: PaintBox = { left: 8, right: 12, up: 20, down: 4 };
/** The raider swings his sword out on the left. */
const RAIDER_BOX: PaintBox = { left: 10, right: 8, up: 18, down: 4 };
const FALLEN_BOX: PaintBox = { left: 8, right: 8, up: 6, down: 5 };

export type SoldierKind = 'hoplite' | 'raider';
/** The way each kind of soldier faces as painted: 1 right, -1 left. */
const PAINTED_FACING: Record<SoldierKind, 1 | -1> = { hoplite: 1, raider: -1 };
const SOLDIER_ART = { hoplite: drawHoplite, raider: drawRaider };

interface Sprite {
  canvas: HTMLCanvasElement | null;
  /** Offset from the anchor and size, in world pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export class SpriteCache {
  private sprites = new Map<string, Sprite>();
  private level = NaN;
  /** Painted in software so trimming can read the pixels back cheaply. */
  private scratch = document.createElement('canvas');
  private scratchCtx = this.scratch.getContext('2d', { willReadFrequently: true })!;

  constructor(private box: PaintBox) {}

  /** Stamps sprite `key` with its anchor at (x, y), painting it first if needed. `scale` is device pixels per world pixel. */
  draw(ctx: Ctx, key: string, x: number, y: number, scale: number, paint: (c: Ctx) => void) {
    const level = zoomLevel(scale);
    if (level !== this.level) {
      this.sprites.clear();
      this.level = level;
    }
    let s = this.sprites.get(key);
    if (!s) {
      s = this.paint(levelScale(level), paint);
      this.sprites.set(key, s);
    }
    if (s.canvas) ctx.drawImage(s.canvas, x + s.x, y + s.y, s.w, s.h);
  }

  private paint(scale: number, paint: (c: Ctx) => void): Sprite {
    const box = this.box;
    const w = Math.ceil((box.left + box.right) * scale);
    const h = Math.ceil((box.up + box.down) * scale);
    if (this.scratch.width < w || this.scratch.height < h) {
      this.scratch.width = Math.max(w, this.scratch.width);
      this.scratch.height = Math.max(h, this.scratch.height);
    }
    const c = this.scratchCtx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(scale, 0, 0, scale, box.left * scale, box.up * scale);
    paint(c);
    const b = paintedBounds(c.getImageData(0, 0, w, h));
    if (!b) return { canvas: null, x: 0, y: 0, w: 0, h: 0 };
    const canvas = document.createElement('canvas');
    canvas.width = b.w;
    canvas.height = b.h;
    canvas.getContext('2d')!.drawImage(this.scratch, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
    return { canvas, x: b.x / scale - box.left, y: b.y / scale - box.up, w: b.w / scale, h: b.h / scale };
  }
}

/** Citizens, hoplites and raiders on screen at once: cached in a few looks and poses. */
export class PeopleSprites {
  private cache = new SpriteCache(PERSON_BOX);
  private hoplites = new SpriteCache(HOPLITE_BOX);
  private raiders = new SpriteCache(RAIDER_BOX);

  private fallen = new SpriteCache(FALLEN_BOX);

  /** A soldier at (x, y) facing right (1) or left (-1): mirrored when he was painted the other way. */
  drawSoldier(ctx: Ctx, kind: SoldierKind, action: SoldierAction, x: number, y: number, t: number, scale: number, facing: 1 | -1 = PAINTED_FACING[kind]) {
    const pose = soldierPose(kind, action, t);
    const cache = kind === 'hoplite' ? this.hoplites : this.raiders;
    const paint = (c: Ctx) => SOLDIER_ART[kind](c, 0, 0, pose.t, action);
    if (facing === PAINTED_FACING[kind]) {
      cache.draw(ctx, pose.key, x, y, scale, paint);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    cache.draw(ctx, pose.key, 0, 0, scale, paint);
    ctx.restore();
  }

  drawFallen(ctx: Ctx, kind: SoldierKind, x: number, y: number, scale: number) {
    this.fallen.draw(ctx, kind, x, y, scale, (c) => drawFallen(c, 0, 0, kind));
  }

  draw(ctx: Ctx, x: number, y: number, t: number, variant: number, mode: Parameters<typeof personPose>[2], scale: number) {
    const pose = personPose(t, variant, mode);
    this.cache.draw(ctx, pose.key, x, y, scale, (c) => drawPerson(c, 0, 0, pose.t, pose.variant, mode));
  }
}

const zoomLevel = (scale: number) => Math.ceil(Math.log2(scale) * STEPS_PER_OCTAVE);
const levelScale = (level: number) => 2 ** (level / STEPS_PER_OCTAVE);

/**
 * Moving building art depends only on the type, stage and clock, never on where it stands,
 * so all buildings of a kind share one frame, repainted a few times a second.
 */
export class MovingSprites {
  private frames = new Map<string, { canvas: HTMLCanvasElement; time: number }>();
  private level = NaN;

  /** Stamps the current frame of `key` with its anchor at (x, y), repainted `fps` times a second; `paint` draws it at time `t`. */
  draw(ctx: Ctx, key: string, x: number, y: number, t: number, fps: number, scale: number, paint: (c: Ctx, t: number) => void) {
    const level = zoomLevel(scale);
    if (level !== this.level) {
      this.frames.clear();
      this.level = level;
    }
    const time = Math.floor(t * fps) / fps;
    let f = this.frames.get(key);
    if (!f) {
      f = { canvas: document.createElement('canvas'), time: NaN };
      this.frames.set(key, f);
    }
    const b = MOVING_BOX;
    if (f.time !== time) this.repaint(f.canvas, levelScale(level), (c) => paint(c, time));
    f.time = time;
    ctx.drawImage(f.canvas, x - b.left, y - b.up, b.left + b.right, b.up + b.down);
  }

  private repaint(canvas: HTMLCanvasElement, scale: number, paint: (c: Ctx) => void) {
    const b = MOVING_BOX;
    const w = Math.ceil((b.left + b.right) * scale);
    const h = Math.ceil((b.up + b.down) * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const c = canvas.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(w / (b.left + b.right), 0, 0, h / (b.up + b.down), b.left * (w / (b.left + b.right)), b.up * (h / (b.up + b.down)));
    paint(c);
  }
}

/** The smallest rectangle holding every pixel that is not fully transparent. */
function paintedBounds(img: ImageData) {
  const { width, height, data } = img;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
