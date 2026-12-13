// Small props shared by buildings: logs, sacks, amphorae, columns, statues, olive trees, ships, fire and ruins.
import { HW, HH, PAL, shade, poly, box, circle, line, diamond, drum, hipRoof, type Ctx } from './primitives';

export function logs(ctx: Ctx, x: number, y: number) {
  for (const [dx, dy] of [
    [0, 0],
    [6, 3],
    [3, -3],
  ]) {
    circle(ctx, x + dx, y + dy, 3.2, '#8a5a34');
    circle(ctx, x + dx, y + dy, 1.6, '#e0b57c');
  }
}

/** Stack of logs lying along the bottom-right axis, cut ends facing the front-right; (x, y) is the nearest end of the bottom row. */
export function woodpile(ctx: Ctx, x: number, y: number, rows: number, length: number) {
  const r = 2.7;
  ctx.lineCap = 'butt';
  for (let row = 0; row < rows; row++)
    // far logs first, so the nearer ones cover their flanks
    for (let i = rows - row - 1; i >= 0; i--) {
      const ex = x + (i + row / 2) * r * 1.9;
      const ey = y - (i + row / 2) * r * 0.95 - r - row * r * 1.7;
      const bx = ex - length;
      const by = ey - length / 2;
      circle(ctx, bx, by, r, '#6b4428');
      line(ctx, r * 2, '#6b4428', [bx, by, ex, ey]);
      line(ctx, r * 0.9, '#8f6040', [bx, by - r * 0.45, ex, ey - r * 0.45]);
      circle(ctx, ex, ey, r, '#7e5130');
      circle(ctx, ex, ey, r * 0.72, '#e0b57c');
      circle(ctx, ex, ey, r * 0.28, '#c4935a');
    }
}

/** Stack of sawn boards lying along the bottom-right axis. */
export function planks(ctx: Ctx, x: number, y: number, layers: number) {
  const lx = 13;
  const ly = 6.5;
  const wx = -5;
  const wy = 2.5;
  for (let i = 0; i < layers; i++) {
    const by = y - i * 2;
    const c = i % 2 ? '#d2a46a' : '#c0915a';
    poly(ctx, [x + wx, by + wy, x + wx + lx, by + wy + ly, x + wx + lx, by + wy + ly - 2, x + wx, by + wy - 2], shade(c, 0.86));
    poly(ctx, [x + wx + lx, by + wy + ly, x + lx, by + ly, x + lx, by + ly - 2, x + wx + lx, by + wy + ly - 2], shade(c, 0.7));
    poly(ctx, [x, by - 2, x + lx, by + ly - 2, x + wx + lx, by + wy + ly - 2, x + wx, by + wy - 2], c);
  }
}

export function sack(ctx: Ctx, x: number, y: number) {
  ctx.beginPath();
  ctx.ellipse(x, y - 3, 3.4, 3.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d8c39a';
  ctx.fill();
  ctx.fillStyle = '#b29a6c';
  ctx.fillRect(x - 1.2, y - 7.5, 2.4, 1.6);
}

/** Amphora with a black-figure band. */
export function amphora(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y - 5 * s, 3.5 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAL.terracotta;
  ctx.fill();
  ctx.fillStyle = PAL.blackFigure;
  ctx.fillRect(x - 3.4 * s, y - 6.5 * s, 6.8 * s, 2.6 * s);
  ctx.fillRect(x - 1.5 * s, y - 12 * s, 3 * s, 3 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x - 2 * s, y - 9 * s, 1.2 * s, 2.5 * s);
}

/** Sail cloth and stripes: merchants sail under bleached linen, raiders under black, the island's warships under Aegean blue. */
const SAILS = {
  trade: { cloth: PAL.sail, stripe: 'rgba(207,106,67,0.75)' },
  raider: { cloth: '#38323d', stripe: 'rgba(158,47,42,0.85)' },
  war: { cloth: PAL.sail, stripe: 'rgba(47,111,168,0.9)' },
};

/** Greek ship: dark hull, painted eye on the prow, square striped sail when `sail` is set. */
export function ship(ctx: Ctx, x: number, y: number, t: number, sail: boolean, look: keyof typeof SAILS = 'trade') {
  const by = y + Math.sin(t * 2 + x) * 1.5;
  poly(ctx, [x - 14, by - 6, x + 12, by - 5, x + 16, by - 9, x + 9, by + 3, x - 10, by + 3], PAL.hull);
  poly(ctx, [x - 13, by - 4, x + 12, by - 3, x + 11, by - 1, x - 12, by - 2], PAL.terracotta);
  circle(ctx, x + 10, by - 5, 1.6, '#f6f1e4');
  circle(ctx, x + 10.3, by - 5, 0.8, PAL.blackFigure);
  if (sail) {
    ctx.strokeStyle = PAL.woodDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 1, by - 5);
    ctx.lineTo(x - 1, by - 28);
    ctx.stroke();
    const w = Math.sin(t * 1.5) * 1;
    poly(ctx, [x - 10, by - 26, x + 8, by - 26, x + 8 + w, by - 11, x - 10 + w, by - 11], SAILS[look].cloth);
    for (let i = 0; i < 3; i++)
      poly(ctx, [x - 10 + i * 6, by - 26, x - 7 + i * 6, by - 26, x - 7 + i * 6 + w, by - 11, x - 10 + i * 6 + w, by - 11], SAILS[look].stripe);
  } else {
    // oars
    ctx.strokeStyle = PAL.woodDark;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = Math.sin(t * 3 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(x - 6 + i * 6, by - 2);
      ctx.lineTo(x - 9 + i * 6 + a, by + 6);
      ctx.stroke();
    }
  }
}

/** Doric column standing on (x, y). */
export function column(ctx: Ctx, x: number, y: number, h: number, r = 2.2) {
  ctx.fillStyle = PAL.marble;
  ctx.fillRect(x - r, y - h, r * 2, h);
  ctx.fillStyle = PAL.marbleShade;
  ctx.fillRect(x, y - h, r, h);
  ctx.fillStyle = 'rgba(120,100,80,0.18)';
  ctx.fillRect(x - r * 0.4, y - h, 0.6, h);
  ctx.fillStyle = PAL.marble;
  ctx.fillRect(x - r - 1, y - h - 1.5, r * 2 + 2, 2);
}

/** Columns along the two front edges of a footprint with scale k at ground (x, y). */
export function colonnade(ctx: Ctx, x: number, y: number, k: number, h: number, perSide: number, sides: 'left' | 'both' = 'both') {
  const hw = HW * k;
  const hh = HH * k;
  const pts: [number, number][] = [];
  for (let i = 0; i < perSide; i++) {
    const u = (i + 0.5) / perSide;
    pts.push([x - hw + u * hw, y + u * hh]);
    if (sides === 'both') pts.push([x + u * hw, y + hh - u * hh]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [px, py] of pts) column(ctx, px, py, h);
}

/** Open hall: two back walls, columns on stone bases along the front and a tiled roof `h` px up. */
export function portico(ctx: Ctx, x: number, y: number, k: number, h: number, columns: string = PAL.wood) {
  const hw = HW * k;
  const hh = HH * k;
  box(ctx, x, y, k + 0.05, 2, PAL.limestone);
  const fy = y - 2;
  poly(ctx, [x - hw, fy, x, fy - hh, x, fy - hh - h, x - hw, fy - h], shade(PAL.plasterWarm, 0.66));
  poly(ctx, [x, fy - hh, x + hw, fy, x + hw, fy - h, x, fy - hh - h], shade(PAL.plasterWarm, 0.82));
  const spots = [[-1, 0], [1, 0], [-0.5, 0.5], [0.5, 0.5], [0, 1]];
  for (const [u, v] of spots) {
    const cx = x + u * hw * 0.94;
    const cy = fy + v * hh * 0.94;
    drum(ctx, cx, cy, 2, 2, 1.5, PAL.limestone);
    drum(ctx, cx, cy - 1.5, 1.3, 1.1, h - 1.5, columns);
  }
  hipRoof(ctx, x, fy - h, k, 7);
}

/** Pediment over a block of the same half sizes, its triangle facing front-left under a tiled roof. */
export function pediment(ctx: Ctx, x: number, y: number, a: number, b: number, rise: number) {
  const lx = x - a - b;
  const ly = y - a / 2 + b / 2;
  const fx = x + a - b;
  const fy = y + a / 2 + b / 2;
  const ax = x - b;
  const ay = y + b / 2 - rise;
  poly(ctx, [lx, ly, ax, ay, ax + 2 * b, ay - b, lx + 2 * b, ly - b], shade(PAL.terracotta, 0.8));
  poly(ctx, [ax, ay, fx, fy, fx + 2 * b, fy - b, ax + 2 * b, ay - b], PAL.terracotta);
  for (let i = 1; i < 4; i++) {
    const d = (i / 4) * 2 * b;
    line(ctx, 0.8, shade(PAL.terracotta, 0.82), [ax + d, ay - d / 2, fx + d, fy - d / 2]);
  }
  poly(ctx, [lx, ly, fx, fy, ax, ay], PAL.marble);
  poly(ctx, [lx + 5, ly + 0.8, fx - 5, fy - 2.6, ax, ay + 2.6], PAL.aegean);
  line(ctx, 1.3, PAL.terracottaDark, [lx, ly, ax, ay, fx, fy]);
  for (const [px, py] of [[lx, ly], [ax, ay], [fx, fy]]) circle(ctx, px, py - 1, 1.3, PAL.ochre);
}

export function statue(ctx: Ctx, x: number, y: number) {
  box(ctx, x, y, 0.12, 7, PAL.marble);
  const top = y - 7;
  ctx.fillStyle = '#a07a45';
  ctx.fillRect(x - 2, top - 10, 4, 10);
  circle(ctx, x, top - 12, 2.2, '#a07a45');
  ctx.fillRect(x + 1, top - 10, 5, 1.5);
}


/** Olive tree: a short thick trunk forking under a low, wide silvery crown. */
export function oliveTree(ctx: Ctx, x: number, y: number, t: number, s = 1) {
  poly(ctx, [x - 2.4 * s, y, x - 1.2 * s, y - 3.5 * s, x - 4 * s, y - 8 * s, x - 2 * s, y - 8 * s, x + 0.2 * s, y - 5 * s, x + 2.4 * s, y - 8 * s, x + 4 * s, y - 8 * s, x + 1.4 * s, y - 3.5 * s, x + 2.4 * s, y], '#7d6a55');
  const sw = Math.sin(t * 1.2 + x) * 0.5;
  const leaf = (dx: number, dy: number, r: number, c: string) => circle(ctx, x + dx * s + sw, y + dy * s, r * s, c);
  leaf(4.2, -10, 4, PAL.oliveDark);
  leaf(-4.2, -10, 4, PAL.olive);
  leaf(0, -12.2, 4.6, shade(PAL.olive, 1.12));
  for (const [dx, dy] of [[-4.6, -8.8], [0.6, -10.6], [4.4, -10]]) leaf(dx, dy, 0.8, '#3f3a52');
}

/** Flames licking up from (x, y), growing with `k` (0-1). */
export function fire(ctx: Ctx, x: number, y: number, t: number, k: number) {
  const tongues: [number, number, number][] = [
    [-7, 0.8, 0],
    [6, 0.9, 2.1],
    [0, 1.2, 4.2],
    [-2, 0.7, 1.3],
  ];
  for (const [dx, size, ph] of tongues) {
    const h = (10 + 6 * Math.sin(t * 9 + ph)) * size * k;
    const fx = x + dx * k + Math.sin(t * 6 + ph);
    poly(ctx, [fx - 3 * size, y, fx + 3 * size, y, fx + Math.sin(t * 7 + ph) * 2, y - h], '#e8742c');
    poly(ctx, [fx - 1.6 * size, y, fx + 1.6 * size, y, fx + Math.sin(t * 8 + ph) * 1.5, y - h * 0.6], '#f6c84a');
  }
  ctx.fillStyle = 'rgba(60,55,55,0.35)';
  for (let i = 0; i < 3; i++) {
    const rise = (t * 0.6 + i / 3) % 1;
    ctx.beginPath();
    ctx.arc(x + Math.sin(t + i * 2) * 4, y - 14 * k - rise * 26, (3 + rise * 6) * k, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** What is left of a burned building: scorched ground, charred beams and a heap of fallen stones. (x, y) is the tile's anchor. */
export function ruin(ctx: Ctx, x: number, y: number) {
  diamond(ctx, x, y, 0.7, '#5b4a3c');
  diamond(ctx, x - 2, y + 1, 0.4, '#43362c');
  ctx.strokeStyle = '#2e2520';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 2);
  ctx.lineTo(x + 2, y - 7);
  ctx.moveTo(x + 4, y + 4);
  ctx.lineTo(x + 12, y - 3);
  ctx.stroke();
  const stones: [number, number, number][] = [
    [-4, -1, 3],
    [3, 1, 2.6],
    [0, -4, 2.4],
    [8, 2, 2],
    [-9, 3, 2.2],
  ];
  for (const [dx, dy, r] of stones) circle(ctx, x + dx, y + dy, r, shade(PAL.limestone, 0.8));
}
