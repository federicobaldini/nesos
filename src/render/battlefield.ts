// What a battle leaves and shows: the fallen lying where they dropped, dust and the glint of blows over the clash, and a bar weighing the two sides.
import type { PlacedItem } from './formations';
import type { PeopleSprites, SoldierKind } from './sprites';
import { LAND_H, iso, type Scene } from './view';

/** Seconds the fallen lie in full view, then fade out over FADE_TIME. */
const LIE_TIME = 30;
const FADE_TIME = 6;
/** Most bodies kept at once: the oldest go first. */
const MAX_BODIES = 80;
/** Pixels around the spot where a man falls, at random. */
const SCATTER = 9;

interface Body {
  x: number;
  y: number;
  /** Offset from the tile's anchor, in pixels. */
  ox: number;
  oy: number;
  kind: SoldierKind;
  born: number;
}

/** A group of men last seen standing: how many, of which side, where, and in which frame. */
interface Group {
  count: number;
  kind: SoldierKind;
  x: number;
  y: number;
  seen: number;
}

/** Counts the standing men of each group from frame to frame, and lays out a body for each one that fell. */
export class Casualties {
  private groups = new Map<string, Group>();
  private bodies: Body[] = [];
  private frame = 0;

  /** `count` of group `key` stand at tile (x, y): any fewer than last time fell there. */
  note(key: string, count: number, kind: SoldierKind, x: number, y: number, now: number) {
    const before = this.groups.get(key);
    this.groups.set(key, { count, kind, x, y, seen: this.frame });
    if (before) this.fall(before.count - count, kind, x, y, now);
  }

  /** Groups named `prefix…` not noted this frame were wiped out: the rest of them lie where they were last seen. */
  sweep(prefix: string, now: number) {
    for (const [k, g] of this.groups) {
      if (!k.startsWith(prefix) || g.seen === this.frame) continue;
      this.fall(g.count, g.kind, g.x, g.y, now);
      this.groups.delete(k);
    }
  }

  private fall(n: number, kind: SoldierKind, x: number, y: number, now: number) {
    for (; n > 0; n--) this.bodies.push({ x, y, ox: (Math.random() - 0.5) * SCATTER * 2, oy: (Math.random() - 0.5) * SCATTER, kind, born: now });
    if (this.bodies.length > MAX_BODIES) this.bodies.splice(0, this.bodies.length - MAX_BODIES);
  }

  /** The groups whose keys start with `prefix` are gone: a later group of that name starts counting afresh. */
  forget(prefix: string) {
    for (const k of this.groups.keys()) if (k.startsWith(prefix)) this.groups.delete(k);
  }

  /** The bodies still lying; call once a frame, after every group has been noted. */
  items(s: Scene, people: PeopleSprites): PlacedItem[] {
    this.frame++;
    this.bodies = this.bodies.filter((b) => s.islandNow - b.born < LIE_TIME + FADE_TIME);
    return this.bodies.map((b) => {
      const p = iso(b.x, b.y);
      const px = p.x + b.ox;
      const py = p.y - LAND_H + b.oy;
      const alpha = Math.min(1, (LIE_TIME + FADE_TIME - (s.islandNow - b.born)) / FADE_TIME);
      return {
        d: b.x + b.y + 0.3,
        x: b.x,
        px,
        py,
        fn: () => {
          s.ctx.globalAlpha = alpha;
          people.drawFallen(s.ctx, b.kind, px, py, s.cam.zoom * s.dpr);
          s.ctx.globalAlpha = 1;
        },
      };
    });
  }
}

const DUST = 'rgba(196,170,120,0.22)';
const SPARK = '#fff1b8';
const HOPLITE_COLOR = '#9e2f2a';
const ENEMY_COLOR = '#3f3846';
/** Size of the bar weighing the two sides, its height above the fight, in pixels. */
const BAR = { w: 28, h: 3, rise: 26 };

/** Two sides locked in battle: dust behind them, blows glinting and the bar weighing them above. `share` is the hoplites' part of the strength. */
export function clashItem(s: Scene, ranks: PlacedItem, share: number, hopliteSide: 1 | -1, t: number): PlacedItem {
  return {
    ...ranks,
    fn: () => {
      clashDust(s, ranks.px, ranks.py, t);
      ranks.fn();
      clashSparks(s, ranks.px, ranks.py, t);
      strengthBar(s, ranks.px, ranks.py, share, hopliteSide);
    },
  };
}

/** Dust kicked up where the front ranks meet, drawn behind the fighters. */
function clashDust(s: Scene, x: number, y: number, t: number) {
  const { ctx } = s;
  ctx.fillStyle = DUST;
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.7 + i / 3) % 1;
    ctx.beginPath();
    ctx.arc(x + (i - 1) * 5, y - 2 - k * 6, 3 + k * 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Glints of bronze where blows land, flashing in turn along the line. */
function clashSparks(s: Scene, x: number, y: number, t: number) {
  const { ctx } = s;
  ctx.strokeStyle = SPARK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    if (Math.sin(t * 9 + i * 2.1) < 0.85) continue;
    const sx = x + (i - 1) * 3;
    const sy = y - 7 - i * 2;
    ctx.moveTo(sx - 2, sy - 2);
    ctx.lineTo(sx + 2, sy + 2);
    ctx.moveTo(sx + 2, sy - 2);
    ctx.lineTo(sx - 2, sy + 2);
  }
  ctx.stroke();
}

/** A bar over the fight: the hoplites' share of the strength on the field, on the side they fight from. */
function strengthBar(s: Scene, x: number, y: number, share: number, hopliteSide: 1 | -1) {
  const { ctx } = s;
  const left = x - BAR.w / 2;
  const top = y - BAR.rise;
  const ours = Math.max(0, Math.min(1, share)) * BAR.w;
  ctx.fillStyle = 'rgba(30,22,16,0.55)';
  ctx.fillRect(left - 1, top - 1, BAR.w + 2, BAR.h + 2);
  ctx.fillStyle = ENEMY_COLOR;
  ctx.fillRect(left, top, BAR.w, BAR.h);
  ctx.fillStyle = HOPLITE_COLOR;
  ctx.fillRect(hopliteSide === 1 ? left : left + BAR.w - ours, top, ours, BAR.h);
}
