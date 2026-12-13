// Resource nodes on the map: trees, rocks, fig bushes and copper veins.
import type { NodeType } from '../../game/defs';
import { PAL, shade, poly, circle, type Ctx } from './primitives';

/** Height of a tree's crown, in world pixels: what leans by the amount given there. */
export const CROWN_HEIGHT = 24;

/** How far a tree's crown sways in the breeze at time `t`, in world pixels; everything else stands still. */
export const breeze = (type: NodeType, rnd: number, t: number) => (type === 'tree' ? Math.sin(t * 1.3 + rnd * 10) * 0.8 : 0);

/** Art of a node standing still: `breeze` and clicks lean it as a whole, so it can be cached. */
export function drawNode(ctx: Ctx, type: NodeType, x: number, y: number, rnd: number) {
  x += (rnd - 0.5) * 8;
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === 'tree') {
    const s = 0.85 + rnd * 0.35;
    if (rnd < 0.35) {
      // cypress
      ctx.fillStyle = PAL.woodDark;
      ctx.fillRect(x - 1.5, y - 5, 3, 5);
      ctx.beginPath();
      ctx.ellipse(x, y - 20 * s, 5.5 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.cypress;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 23 * s, 2.5 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade(PAL.cypress, 1.25);
      ctx.fill();
    } else if (rnd < 0.75) {
      // umbrella (stone) pine
      ctx.strokeStyle = '#7a5538';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y - 14 * s, x, y - 24 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y - 26 * s, 15 * s, 6.5 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.pine;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 28.5 * s, 11 * s, 4.2 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.pineLight;
      ctx.fill();
    } else {
      // holm oak
      ctx.fillStyle = '#7a5134';
      ctx.fillRect(x - 2, y - 12 * s, 4, 12 * s);
      circle(ctx, x, y - 20 * s, 11 * s, '#4a8540');
      circle(ctx, x - 4 * s, y - 24 * s, 7 * s, '#5f9c50');
      circle(ctx, x + 5 * s, y - 18 * s, 5 * s, '#3d7536');
    }
  } else if (type === 'rock') {
    poly(ctx, [x - 12, y, x - 9, y - 9, x - 2, y - 13, x + 8, y - 10, x + 12, y - 2, x + 6, y + 3, x - 6, y + 3], '#d9d3c7');
    poly(ctx, [x - 9, y - 9, x - 2, y - 13, x + 8, y - 10, x + 2, y - 5, x - 6, y - 5], '#f8f6f0');
    ctx.strokeStyle = 'rgba(120,120,130,0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 2);
    ctx.lineTo(x - 1, y - 6);
    ctx.lineTo(x + 6, y - 4);
    ctx.stroke();
    if (rnd > 0.5) poly(ctx, [x + 9, y + 4, x + 11, y - 1, x + 16, y - 1, x + 17, y + 4], '#ccc5b8');
  } else if (type === 'copper') {
    // weathered outcrop streaked with green malachite and coppery rust
    poly(ctx, [x - 11, y + 1, x - 8, y - 7, x - 1, y - 11, x + 7, y - 8, x + 11, y - 1, x + 5, y + 3, x - 5, y + 3], '#8f7b6a');
    poly(ctx, [x - 8, y - 7, x - 1, y - 11, x + 7, y - 8, x + 2, y - 4, x - 5, y - 4], '#a8927e');
    for (const [dx, dy, c] of [
      [-5, -3, '#4fa08a'],
      [3, -7, '#5fb39a'],
      [6, -1, '#c9773e'],
      [-1, 0, '#c9773e'],
    ] as [number, number, string][])
      poly(ctx, [x + dx, y + dy, x + dx + 3, y + dy - 1.2, x + dx + 2, y + dy + 1, x + dx - 1, y + dy + 1.5], c);
    if (rnd > 0.5) poly(ctx, [x + 9, y + 4, x + 11, y, x + 15, y, x + 16, y + 4], '#7d6a5a');
  } else {
    // fig tree
    ctx.strokeStyle = '#8a7560';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 3, y - 6, x, y - 10);
    ctx.stroke();
    circle(ctx, x - 6, y - 12, 6.5, '#467f3c');
    circle(ctx, x + 6, y - 12, 6.5, '#3e7535');
    circle(ctx, x, y - 17, 7.5, '#5a984a');
    for (const [dx, dy] of [
      [-6, -13],
      [3, -19],
      [7, -10],
      [-1, -10],
      [-4, -18],
    ])
      circle(ctx, x + dx, y + dy, 1.9, PAL.fig);
  }
}
