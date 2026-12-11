// Talos, the bronze giant of the Talos boon: striding through the shallows, or asleep standing up.
import { PAL, circle, poly, shade, type Ctx } from './primitives';

const BRONZE = '#c98b3c';
const CREST = '#9e2f2a';
/** Strides per second, in radians of leg swing. */
const STRIDE_PACE = 2.4;

function leg(ctx: Ctx, x: number, y: number, swing: number, f: number) {
  const foot = x + swing * 9;
  poly(ctx, [x - 3.5, y - 30, x + 3.5, y - 30, foot + 3, y - 2, foot - 3, y - 2], shade(BRONZE, f));
  poly(ctx, [foot - 4, y - 3, foot + 5, y - 3, foot + 5, y, foot - 4, y], shade(BRONZE, f * 0.8));
}

/** (x, y) is where the feet stand in the water; `flip` turns him to walk left. */
export function drawTalos(ctx: Ctx, x: number, y: number, t: number, awake: boolean, flip: boolean) {
  const swing = awake ? Math.sin(t * STRIDE_PACE) : 0;
  const bob = awake ? Math.abs(Math.cos(t * STRIDE_PACE)) * 1.5 : 0;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = -bob;
  leg(ctx, -4, by, -swing, 0.7);
  leg(ctx, 4, by, swing, 0.85);
  // kilt, chest and arms
  poly(ctx, [-10, by - 28, 10, by - 28, 8, by - 36, -8, by - 36], shade(BRONZE, 0.75));
  poly(ctx, [-11, by - 36, 11, by - 36, 13, by - 58, -13, by - 58], BRONZE);
  poly(ctx, [-6, by - 52, 6, by - 52, 4, by - 40, -4, by - 40], shade(BRONZE, 1.15));
  poly(ctx, [11, by - 57, 16, by - 55, 14 - swing * 4, by - 34, 10 - swing * 4, by - 35], shade(BRONZE, 0.9));
  poly(ctx, [-11, by - 57, -16, by - 55, -14 + swing * 4, by - 34, -10 + swing * 4, by - 35], shade(BRONZE, 0.65));
  // head under a crested helmet; glowing eyes while he is awake
  circle(ctx, 0, by - 64, 7, BRONZE);
  poly(ctx, [-8, by - 66, 8, by - 66, 6, by - 73, -6, by - 73], shade(BRONZE, 0.85));
  poly(ctx, [-9, by - 72, 9, by - 72, 6, by - 79, -6, by - 79], CREST);
  circle(ctx, 3, by - 64, 1.3, awake ? '#ffd76a' : PAL.hull);
  ctx.restore();
}
