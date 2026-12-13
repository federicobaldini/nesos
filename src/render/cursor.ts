// Tile markers under the objects: highlighted building types, the reach of a building's mood, the selection, and the hover cursor for each tool.
import { BUILDINGS, type NodeType } from '../game/defs';
import { SIZE } from '../game/island';
import { diamondPath } from './art/primitives';
import { drawMoodZone } from './moodZone';
import { LAND_H, iso, type Scene } from './view';

export function drawCursor(s: Scene) {
  drawHighlights(s);
  drawMoodZone(s);
  drawSelection(s);
  drawHover(s);
}

function drawHighlights(s: Scene) {
  const { ctx, game, highlight } = s;
  if (!highlight.size) return;
  const pulse = 0.55 + Math.sin(s.now * 4) * 0.25;
  for (const b of game.buildings) {
    if (!highlight.has(b.type)) continue;
    const p = iso(b.x, b.y);
    diamondPath(ctx, p.x, p.y - s.lift[b.y * SIZE + b.x], 1);
    ctx.fillStyle = `rgba(255,211,77,${0.25 * pulse})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255,190,40,${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

function drawSelection(s: Scene) {
  if (!s.selected) return;
  const p = iso(s.selected.x, s.selected.y);
  s.ctx.strokeStyle = '#ffd34d';
  s.ctx.lineWidth = 2.5;
  diamondPath(s.ctx, p.x, p.y - LAND_H, (BUILDINGS[s.selected.type].size ?? 1) - 0.05);
  s.ctx.stroke();
}

/** Fill the hovered tile's diamond, scaled by k. */
function fillHover(s: Scene, k: number, color: string) {
  const p = iso(s.hover!.x, s.hover!.y);
  s.ctx.fillStyle = color;
  diamondPath(s.ctx, p.x, p.y - LAND_H, k);
  s.ctx.fill();
}

function drawHover(s: Scene) {
  const { ctx, game, hover: h, ghost } = s;
  if (!h || !game.isActive(h.x, h.y)) return;
  if (ghost === 'demolish') {
    const b = game.buildingAt(h.x, h.y);
    const target = game.isRoad(h.x, h.y) || !!game.tileAt(h.x, h.y)!.node || (!!b && b.type !== 'hall');
    fillHover(s, 1, target ? 'rgba(255,80,60,0.45)' : 'rgba(255,255,255,0.15)');
  } else if (ghost === 'road') {
    const ok = !game.roadError(h.x, h.y);
    fillHover(s, ok ? 0.5 : 1, ok ? 'rgba(255,240,200,0.6)' : 'rgba(255,90,80,0.35)');
  } else if (ghost) {
    const ok = !game.placementError(ghost, h.x, h.y);
    fillHover(s, BUILDINGS[ghost].size ?? 1, ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,90,80,0.35)');
    const need = BUILDINGS[ghost].needsAdjacent;
    if (need) outlineNearbyNodes(s, need);
  } else {
    const p = iso(h.x, h.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    diamondPath(ctx, p.x, p.y - LAND_H, 1);
    ctx.stroke();
  }
}

/** While placing a building that works nearby nodes, outline the ones it would use. */
function outlineNearbyNodes(s: Scene, need: NodeType) {
  const { ctx, game, hover: h } = s;
  ctx.strokeStyle = '#fff3a0';
  ctx.lineWidth = 2;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const tx = h!.x + dx;
      const ty = h!.y + dy;
      if ((!dx && !dy) || !game.isActive(tx, ty) || game.tileAt(tx, ty)!.node !== need) continue;
      const q = iso(tx, ty);
      diamondPath(ctx, q.x, q.y - LAND_H, 0.7);
      ctx.stroke();
    }
}
