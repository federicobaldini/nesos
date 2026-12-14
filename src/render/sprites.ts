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
/** The Great Temple stands on nine tiles. */
export const TEMPLE_BOX: PaintBox = { left: 100, right: 100, up: 130, down: 54 };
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

/** A rectangle around the anchor, in world pixels. */
interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Cached {
  /** Zoom step it was painted at. */
  level: number;
  /** Count of zoom steps taken when it was last stamped. */
  seen: number;
}

interface Sprite extends Cached {
  /** Null when the art paints nothing. */
  canvas: HTMLCanvasElement | null;
  /** The pixels painted, whatever the zoom: found once, so painting it again needs no reading back. */
  art: Bounds;
  /** Where the canvas goes: the art and a pixel or so around it. */
  box: Bounds;
}

/**
 * After a zoom step, sprites already painted are stretched until repainted at the new size, at most this many a frame:
 * repainting all at once made zooming stutter.
 */
const REPAINTS_PER_FRAME = 10;
let repaintsLeft = REPAINTS_PER_FRAME;
/** Called once a frame, before any sprite is drawn. */
export function startSpriteFrame() {
  repaintsLeft = REPAINTS_PER_FRAME;
}

/** Sprites not stamped for this many zoom steps are dropped: about the whole zoom range, so zooming in and out keeps them. */
const KEEP_STEPS = 10;

/** Sprites by key, each remembering the zoom step it was painted at. */
class ZoomCache<T extends Cached> {
  level = NaN;
  private items = new Map<string, T>();
  private steps = 0;

  setScale(scale: number) {
    const level = zoomLevel(scale);
    if (level === this.level) return;
    this.level = level;
    this.steps++;
    for (const [key, it] of this.items) if (this.steps - it.seen > KEEP_STEPS) this.items.delete(key);
  }
  get(key: string) {
    const it = this.items.get(key);
    if (it) it.seen = this.steps;
    return it;
  }
  add(key: string, it: Omit<T, 'seen'>) {
    const item = { ...it, seen: this.steps } as T;
    this.items.set(key, item);
    return item;
  }
  /** Whether a sprite painted at another zoom step gets its turn to be repainted in this frame. */
  mayRepaint(it: T) {
    if (it.level === this.level || repaintsLeft <= 0) return false;
    repaintsLeft--;
    return true;
  }
}

export class SpriteCache {
  private sprites = new ZoomCache<Sprite>();
  /** Painted in software so trimming can read the pixels back cheaply. */
  private scratch = document.createElement('canvas');
  private scratchCtx = this.scratch.getContext('2d', { willReadFrequently: true })!;

  constructor(private room: PaintBox) {}

  /** Stamps sprite `key` with its anchor at (x, y), painting it first if needed. `scale` is device pixels per world pixel. */
  draw(ctx: Ctx, key: string, x: number, y: number, scale: number, paint: (c: Ctx) => void) {
    const { sprites } = this;
    sprites.setScale(scale);
    let s = sprites.get(key);
    if (!s) {
      const art = this.measure(levelScale(sprites.level), paint);
      s = sprites.add(key, { level: NaN, canvas: art && document.createElement('canvas'), art: art ?? NOTHING, box: NOTHING });
      paintSprite(s, sprites.level, paint);
    } else if (sprites.mayRepaint(s)) paintSprite(s, sprites.level, paint);
    if (s.canvas) ctx.drawImage(s.canvas, x + s.box.x, y + s.box.y, s.box.w, s.box.h);
  }

  /** The rectangle the art paints, or null if it paints nothing. */
  private measure(scale: number, paint: (c: Ctx) => void): Bounds | null {
    const { room } = this;
    const w = Math.ceil((room.left + room.right) * scale);
    const h = Math.ceil((room.up + room.down) * scale);
    if (this.scratch.width < w || this.scratch.height < h) {
      this.scratch.width = Math.max(w, this.scratch.width);
      this.scratch.height = Math.max(h, this.scratch.height);
    }
    const c = this.scratchCtx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(scale, 0, 0, scale, room.left * scale, room.up * scale);
    paint(c);
    const b = paintedBounds(c.getImageData(0, 0, w, h));
    return b && { x: b.x / scale - room.left, y: b.y / scale - room.up, w: b.w / scale, h: b.h / scale };
  }
}

const NOTHING: Bounds = { x: 0, y: 0, w: 0, h: 0 };

/** Paints a sprite at a zoom step, on whole pixels with one to spare on each side for soft edges. */
function paintSprite(s: Sprite, level: number, paint: (c: Ctx) => void) {
  s.level = level;
  if (!s.canvas) return;
  const { art, canvas } = s;
  const scale = levelScale(level);
  const x = Math.floor(art.x * scale) - 1;
  const y = Math.floor(art.y * scale) - 1;
  canvas.width = Math.ceil((art.x + art.w) * scale) + 1 - x;
  canvas.height = Math.ceil((art.y + art.h) * scale) + 1 - y;
  s.box = { x: x / scale, y: y / scale, w: canvas.width / scale, h: canvas.height / scale };
  const c = canvas.getContext('2d')!;
  c.setTransform(scale, 0, 0, scale, -x, -y);
  paint(c);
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
  private frames = new ZoomCache<Cached & { canvas: HTMLCanvasElement; step: number }>();

  /** Stamps the current frame of `key` with its anchor at (x, y), repainted `fps` times a second of `now`; `paint` draws it at the island's time, so a faster game costs no more repaints. */
  draw(ctx: Ctx, key: string, x: number, y: number, now: number, fps: number, scale: number, paint: (c: Ctx) => void) {
    const { frames } = this;
    frames.setScale(scale);
    const step = Math.floor(now * fps);
    const f = frames.get(key) ?? frames.add(key, { level: NaN, canvas: document.createElement('canvas'), step: NaN });
    if (f.step !== step || frames.mayRepaint(f)) {
      this.repaint(f.canvas, levelScale(frames.level), paint);
      f.level = frames.level;
      f.step = step;
    }
    const b = MOVING_BOX;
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
export function paintedBounds(img: ImageData) {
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
