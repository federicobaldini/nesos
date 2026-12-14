// The happiness view of the whole island: every cottage coloured and marked with its own happiness, and the buildings that cheer or annoy them outlined.
import { BUILDINGS, type BuildingId } from '../game/defs';
import { cottageMoods, isFelt } from '../game/happiness';
import type { Building } from '../game/types';
import { houseTop } from './art/houses';
import { HH, HW } from './art/primitives';
import { LAND_H, inView, iso, type Scene } from './view';

/** Colours of a cottage, from the saddest; each holds below its happiness in percent. */
export const MOOD_BANDS = [
  { below: 1, color: '#c2493c', text: '#fff8ec', name: '0%' },
  { below: 25, color: '#e58a3c', text: '#2f211a', name: '1–24%' },
  { below: 50, color: '#f2cb4c', text: '#2f211a', name: '25–49%' },
  { below: 75, color: '#a5c654', text: '#2f211a', name: '50–74%' },
  { below: Infinity, color: '#3f8444', text: '#fff8ec', name: '75% or more' },
];
/** Outlines of the buildings that make the mood; `idle` ones would, but are not at work. */
export const MAKER_COLORS = { good: '#ffc93c', bad: '#c2493c', idle: '#8b8178' };

/** Seconds between two looks at the cottages: what their mood depends on changes slowly. */
const REFRESH = 0.5;
/** Marks with the number, in screen pixels, and the dots that replace them where the cottages are too close together on screen. */
const TAG = { w: 38, h: 18, px: 12, fromZoom: 1.15 };
const DOT_R = 6;

interface Mark {
  x: number;
  y: number;
  /** Height of the cottage's roof over its tile, in world pixels. */
  top: number;
  text: string;
}

/** Whether a building has no part in the happiness view, and fades back. */
export const isOutsideMood = (type: BuildingId) => type !== 'house' && !BUILDINGS[type].mood;

export class MoodView {
  private readAt = -Infinity;
  /** Cottages of each band, in the order of `MOOD_BANDS`. */
  private homes: Mark[][] = [];
  private makers: { color: string; list: Building[] }[] = [];

  constructor(private s: Scene) {}

  /** Coloured tiles and outlines on the ground, under the buildings. */
  drawGround() {
    if (!this.s.moodView) return;
    this.read();
    const { ctx } = this.s;
    this.homes.forEach((marks, i) => {
      ctx.beginPath();
      for (const m of marks) addDiamond(ctx, m.x, m.y, 1);
      ctx.fillStyle = MOOD_BANDS[i].color;
      ctx.fill();
    });
    ctx.lineWidth = 2.5;
    for (const { color, list } of this.makers) {
      ctx.beginPath();
      for (const b of list) {
        const p = iso(b.x, b.y);
        addDiamond(ctx, p.x, p.y - LAND_H, (BUILDINGS[b.type].size ?? 1) - 0.05);
      }
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }

  /** Each cottage's happiness over its roof, the same size on screen at any zoom. */
  drawMarks() {
    const { ctx, cam } = this.s;
    const px = 1 / cam.zoom;
    const numbered = cam.zoom >= TAG.fromZoom;
    // numbers stand on the roof so as not to hide it; dots, seen from afar, stay on it to tell whose they are
    const lift = numbered ? (TAG.h / 2) * px : 0;
    const markY = (m: Mark) => m.y - m.top - lift;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${TAG.px * px}px ui-rounded, system-ui, sans-serif`;
    ctx.lineWidth = 1.5 * px;
    ctx.strokeStyle = '#fff8ec';
    this.homes.forEach((all, i) => {
      const marks = all.filter((m) => inView(this.s, m.x, markY(m), TAG.w * px, TAG.w * px));
      if (!marks.length) return;
      ctx.beginPath();
      for (const m of marks) addMark(ctx, m.x, markY(m), px, numbered);
      ctx.fillStyle = MOOD_BANDS[i].color;
      ctx.fill();
      ctx.stroke();
      if (!numbered) return;
      ctx.fillStyle = MOOD_BANDS[i].text;
      for (const m of marks) ctx.fillText(m.text, m.x, markY(m) + px);
    });
    ctx.textBaseline = 'alphabetic';
  }

  private read() {
    const { game, now } = this.s;
    if (now - this.readAt < REFRESH) return;
    this.readAt = now;
    this.homes = MOOD_BANDS.map(() => []);
    for (const { home, value } of cottageMoods(game)) {
      const percent = Math.round(value * 100);
      const p = iso(home.x, home.y);
      this.homes[MOOD_BANDS.findIndex((band) => percent < band.below)].push({ x: p.x, y: p.y - LAND_H, top: houseTop(home.id), text: `${percent}%` });
    }
    const makers = game.buildings.filter((b) => BUILDINGS[b.type].mood);
    const cheers = (b: Building) => BUILDINGS[b.type].mood!.amount > 0;
    this.makers = [
      { color: MAKER_COLORS.idle, list: makers.filter((b) => !isFelt(b)) },
      { color: MAKER_COLORS.good, list: makers.filter((b) => isFelt(b) && cheers(b)) },
      { color: MAKER_COLORS.bad, list: makers.filter((b) => isFelt(b) && !cheers(b)) },
    ];
  }
}

/** Adds a tile's diamond, scaled by k, to the path: many tiles are then a single fill. */
export function addDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, k: number) {
  ctx.moveTo(x, y - HH * k);
  ctx.lineTo(x + HW * k, y);
  ctx.lineTo(x, y + HH * k);
  ctx.lineTo(x - HW * k, y);
  ctx.closePath();
}

function addMark(ctx: CanvasRenderingContext2D, x: number, y: number, px: number, numbered: boolean) {
  if (numbered) {
    ctx.roundRect(x - (TAG.w / 2) * px, y - (TAG.h / 2) * px, TAG.w * px, TAG.h * px, (TAG.h / 2) * px);
    return;
  }
  ctx.moveTo(x + DOT_R * px, y);
  ctx.arc(x, y, DOT_R * px, 0, Math.PI * 2);
}
