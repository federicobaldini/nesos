// A feast seen on the map: petals falling over the theatres and the Agora. (The dancers are the strollers of traffic.ts, the lights the lamps of lighting.ts.)
import type { BuildingId } from '../game/defs';
import { LAND_H, inView, iso, type DrawItem, type Scene } from './view';

const VENUES = new Set<BuildingId>(['hall', 'theater']);
const PETALS = 14;
const COLORS = ['#f6c84a', '#e86f6f', '#fffbe8', '#c98bd0'];
/** How far petals fall and how wide they spread, in pixels, and their falls per second. */
const FALL = { height: 74, spread: 46, pace: 0.16 };

export function feastItems(s: Scene, t: number): DrawItem[] {
  if (!s.game.feasts.on) return [];
  return s.game.buildings
    .filter((b) => VENUES.has(b.type))
    .flatMap((b) => {
      const p = iso(b.x, b.y);
      const y = p.y - LAND_H;
      if (!inView(s, p.x, y, FALL.height, 0)) return [];
      return [{ d: b.x + b.y + 0.6, x: b.x, fn: () => petals(s.ctx, p.x, y, t + b.id) }];
    });
}

function petals(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  for (let i = 0; i < PETALS; i++) {
    const fall = (t * FALL.pace + i / PETALS) % 1;
    // a step of the golden ratio spreads them without a pattern
    const across = ((i * 0.618) % 1) - 0.5;
    ctx.globalAlpha = Math.min(1, (1 - fall) * 4);
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fillRect(x + across * FALL.spread + Math.sin(t * 2 + i) * 4, y - FALL.height * (1 - fall), 2.2, 1.6);
  }
  ctx.globalAlpha = 1;
}
