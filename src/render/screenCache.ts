// Offscreen layer a margin larger than the screen: repainted only when stale, shifted and stretched while the camera moves.
import type { Ctx } from './art/primitives';
import type { Scene } from './view';

/**
 * Screen points painted beyond each edge of the view: while the camera moves the cached image is shifted and stretched,
 * and repainted only once it no longer covers the view, gets too blurred, or the camera comes to rest.
 */
const MARGIN = 160;
/** Most the image is magnified while zooming in before it is painted again. */
const MAX_STRETCH = 1.25;
/** Frames the camera holds still before it counts as at rest: wheel steps come further apart than frames. */
const REST_FRAMES = 4;

export class ScreenCache {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private key = '';
  /** The camera the cache was painted for, and that of the previous frame. */
  private painted = { x: 0, y: 0, zoom: 1 };
  private last = { x: NaN, y: NaN, zoom: NaN };
  private stillFrames = 0;

  constructor(private s: Scene) {}

  invalidate() {
    this.key = '';
  }

  /**
   * Copies the layer to the screen, first repainting it with `paint` (in world space, culled
   * against the view grown by the margin) when `key` or the screen size changed or the image no longer does for the camera.
   */
  draw(key: string, paint: (c: Ctx) => void) {
    const { w, h, dpr } = this.s;
    const fullKey = `${key}|${w}|${h}|${dpr}`;
    if (fullKey !== this.key || this.outgrown() || (this.resting() && this.moved())) this.repaint(fullKey, paint);
    this.blit();
  }

  private resting() {
    const { cam } = this.s;
    const { last } = this;
    const still = cam.x === last.x && cam.y === last.y && cam.zoom === last.zoom;
    this.stillFrames = still ? this.stillFrames + 1 : 0;
    Object.assign(last, { x: cam.x, y: cam.y, zoom: cam.zoom });
    return this.stillFrames >= REST_FRAMES;
  }

  private moved() {
    const { cam } = this.s;
    const { painted } = this;
    return cam.x !== painted.x || cam.y !== painted.y || cam.zoom !== painted.zoom;
  }

  /** How much the image must be stretched for the camera, and the offset of its centre from the screen's, in screen points. */
  private placement() {
    const { cam } = this.s;
    const { painted } = this;
    return { stretch: cam.zoom / painted.zoom, ox: (painted.x - cam.x) * cam.zoom, oy: (painted.y - cam.y) * cam.zoom };
  }

  /** The image no longer covers the view, or is magnified too much. */
  private outgrown() {
    const { w, h } = this.s;
    const { stretch, ox, oy } = this.placement();
    const spare = (size: number) => (size / 2 + MARGIN) * stretch - size / 2;
    return stretch > MAX_STRETCH || Math.abs(ox) > spare(w) || Math.abs(oy) > spare(h);
  }

  private blit() {
    const { ctx, dpr } = this.s;
    const { stretch, ox, oy } = this.placement();
    const w = this.canvas.width * stretch;
    const h = this.canvas.height * stretch;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.canvas, (ctx.canvas.width - w) / 2 + ox * dpr, (ctx.canvas.height - h) / 2 + oy * dpr, w, h);
    ctx.restore();
  }

  private repaint(key: string, paint: (c: Ctx) => void) {
    const { ctx, cam, view, dpr } = this.s;
    this.key = key;
    Object.assign(this.painted, { x: cam.x, y: cam.y, zoom: cam.zoom });
    const pad = marginPixels(dpr);
    const w = ctx.canvas.width + pad * 2;
    const h = ctx.canvas.height + pad * 2;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(new DOMMatrix().translate(pad, pad).multiply(ctx.getTransform()));
    const m = MARGIN / cam.zoom;
    view.x0 -= m;
    view.y0 -= m;
    view.x1 += m;
    view.y1 += m;
    paint(c);
    view.x0 += m;
    view.y0 += m;
    view.x1 -= m;
    view.y1 -= m;
  }
}

const marginPixels = (dpr: number) => Math.round(MARGIN * dpr);
