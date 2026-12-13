// The reach of a building's mood, shown while placing or selecting it: the tiles it touches, the cottages in it, and what a cottage would feel.
import { BUILDINGS, type BuildingId } from '../game/defs';
import { cottagesInReach, happinessOf, moodSources } from '../game/happiness';
import { diamondPath } from './art/primitives';
import { LAND_H, iso, type Scene } from './view';

const TINTS = {
  good: { zone: 'rgba(255,214,110,0.28)', mark: '#ffc93c' },
  bad: { zone: 'rgba(120,70,90,0.24)', mark: '#c2493c' },
};
/** The label floats this high above the tile, in world pixels, with text this tall on screen. */
const LABEL = { rise: 64, px: 14 };

const tintOf = (type: BuildingId) => (BUILDINGS[type].mood!.amount > 0 ? TINTS.good : TINTS.bad);
const percent = (v: number) => `${v > 0 ? '+' : ''}${v}%`;

/** The building whose mood matters now: the one in hand under the cursor, or the one selected. */
function subject(s: Scene): { type: BuildingId; x: number; y: number } | null {
  const { ghost, hover: h, selected } = s;
  if (ghost === 'road' || ghost === 'demolish') return null;
  if (ghost) return h && s.game.isActive(h.x, h.y) ? { type: ghost, x: h.x, y: h.y } : null;
  return selected;
}

/** Marks on the ground, under the buildings. */
export function drawMoodZone(s: Scene) {
  const b = subject(s);
  if (!b) return;
  if (b.type === 'house') {
    for (const type of moodSources(s.game, b.x, b.y).map((m) => m.type)) outline(s, nearest(s, type, b), tintOf(type).mark);
    return;
  }
  if (!BUILDINGS[b.type].mood) return;
  fillZone(s, b, BUILDINGS[b.type].mood!.radius, tintOf(b.type).zone);
  for (const home of cottagesInReach(s.game, b.type, b.x, b.y)) outline(s, home, tintOf(b.type).mark);
}

/** What it comes to, in words above the building in hand. */
export function drawMoodLabel(s: Scene) {
  const b = s.ghost && subject(s);
  if (!b) return;
  if (b.type === 'house') label(s, b, `Happiness ${Math.round(happinessOf(s.game, moodSources(s.game, b.x, b.y)) * 100)}%`);
  else if (BUILDINGS[b.type].mood) {
    const n = cottagesInReach(s.game, b.type, b.x, b.y).length;
    label(s, b, `${percent(BUILDINGS[b.type].mood!.amount)} for ${n} cottage${n === 1 ? '' : 's'}`);
  }
}

function nearest(s: Scene, type: BuildingId, to: { x: number; y: number }) {
  const far = (b: { x: number; y: number }) => Math.hypot(b.x - to.x, b.y - to.y);
  return s.game.buildings.filter((b) => b.type === type).reduce((a, b) => (far(b) < far(a) ? b : a));
}

/** All the tiles in one path, so the whole zone is a single fill. */
function fillZone(s: Scene, at: { x: number; y: number }, radius: number, color: string) {
  const { ctx, game } = s;
  const r = Math.floor(radius);
  ctx.beginPath();
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      if (Math.hypot(dx, dy) > radius || !game.isActive(at.x + dx, at.y + dy)) continue;
      const p = iso(at.x + dx, at.y + dy);
      addDiamond(ctx, p.x, p.y - LAND_H);
    }
  ctx.fillStyle = color;
  ctx.fill();
}

function addDiamond(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const right = iso(0.5, -0.5).x;
  const down = iso(0.5, 0.5).y;
  ctx.moveTo(x, y - down);
  ctx.lineTo(x + right, y);
  ctx.lineTo(x, y + down);
  ctx.lineTo(x - right, y);
  ctx.closePath();
}

function outline(s: Scene, at: { x: number; y: number }, color: string) {
  const p = iso(at.x, at.y);
  s.ctx.strokeStyle = color;
  s.ctx.lineWidth = 2.5;
  diamondPath(s.ctx, p.x, p.y - LAND_H, 0.95);
  s.ctx.stroke();
}

function label(s: Scene, at: { x: number; y: number }, text: string) {
  const { ctx } = s;
  const px = 1 / s.cam.zoom;
  const p = iso(at.x, at.y);
  const y = p.y - LAND_H - LABEL.rise;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.font = `bold ${LABEL.px * px}px ui-rounded, system-ui, sans-serif`;
  ctx.lineWidth = 4 * px;
  ctx.strokeStyle = 'rgba(40,30,20,0.7)';
  ctx.strokeText(text, p.x, y);
  ctx.fillStyle = '#fffbe8';
  ctx.fillText(text, p.x, y);
}
