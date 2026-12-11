// Offscreen layer a margin larger than the screen: repainted only when stale, shifted while the camera pans.
import type { Ctx } from './art/primitives';
import type { Scene } from './view';

/**
 * Screen points painted beyond each edge of the view: a pan shifts the cached image and
 * repaints it only once it runs past this margin, or when the camera comes to rest.
 */
const PAN_MARGIN = 160;

export class ScreenCache {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private key = '';
  /** Camera position the cache was painted at, and on the previous frame. */
  private paintedCam = { x: 0, y: 0 };
  private lastCam = { x: NaN, y: NaN };

  constructor(private s: Scene) {}

  invalidate() {
    this.key = '';
  }

  /**
   * Copies the layer to the screen, first repainting it with `paint` (in world space, culled
   * against the view grown by the margin) when `key`, the zoom or the screen size changed.
   */
  draw(key: string, paint: (c: Ctx) => void) {
    const { cam, w, h, dpr } = this.s;
    const fullKey = `${key}|${cam.zoom}|${w}|${h}|${dpr}`;
    const ox = (this.paintedCam.x - cam.x) * cam.zoom;
    const oy = (this.paintedCam.y - cam.y) * cam.zoom;
    const resting = cam.x === this.lastCam.x && cam.y === this.lastCam.y;
    this.lastCam.x = cam.x;
    this.lastCam.y = cam.y;
    const outside = Math.abs(ox) > PAN_MARGIN || Math.abs(oy) > PAN_MARGIN;
    if (fullKey !== this.key || outside || (resting && (ox || oy))) {
      this.repaint(fullKey, paint);
      this.blit(0, 0);
    } else this.blit(ox, oy);
  }

  /** Copies the cache with its centre shifted by (ox, oy) screen points. */
  private blit(ox: number, oy: number) {
    const { ctx, dpr } = this.s;
    const pad = marginPixels(dpr);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.canvas, ox * dpr - pad, oy * dpr - pad);
    ctx.restore();
  }

  private repaint(key: string, paint: (c: Ctx) => void) {
    const { ctx, cam, view, dpr } = this.s;
    this.key = key;
    this.paintedCam.x = cam.x;
    this.paintedCam.y = cam.y;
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
    const m = PAN_MARGIN / cam.zoom;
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

const marginPixels = (dpr: number) => Math.round(PAN_MARGIN * dpr);
