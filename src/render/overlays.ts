// Overlays drawn above everything in the world: building status badges (and the theatre boon's mask), the rival islands' names and floating gain particles.
import { STAGES } from '../game/defs';
import type { Building } from '../game/types';
import { iconImage, type IconId } from '../ui/icons';
import { LAND_H, inView, iso, type Scene } from './view';

interface Particle {
  icon?: IconId;
  x: number;
  y: number;
  text: string;
  born: number;
}

/** Seconds a particle floats before fading out. */
const PARTICLE_LIFE = 1;
/** How far a particle rises over its life, in pixels. */
const PARTICLE_RISE = 28;
/** Radius of a status badge. */
const BADGE_R = 8;
/**
 * Seen from further away than this zoom, badges are gathered into one for each zone of this many tiles a side,
 * so that a large town is not hidden under them. They are worked out again every so many seconds.
 */
const ZONES = { belowZoom: 1.25, tiles: 6, refresh: 0.5 };
/** A zone's badge, in screen pixels: it stays readable however far the view is. */
const ZONE_BADGE_R = 11;
/** The tutorial's arrow in screen pixels (half its width, its height, how high it hops), and its rise over the ground in world pixels. */
const POINTER = { w: 13, h: 30, hop: 9, rise: 48 };
/** A rival's name floats this high above its centre, in pixels. */
const RIVAL_LABEL_RISE = 100;

const STATUS_ICON: Record<Exclude<Building['status'], 'ok'>, IconId> = {
  noRoad: 'noroad',
  noWorkers: 'sleep',
  paused: 'pause',
  noInput: 'warning',
  noNodes: 'warning',
  fire: 'warning',
};

/** The badge of a zone: its most common trouble and how many buildings have it, over one of them. */
interface ZoneBadge {
  building: Building;
  icon: IconId;
  count: number;
}

export class Overlays {
  private particles: Particle[] = [];
  private zones: { at: number; badges: ZoneBadge[] } = { at: -Infinity, badges: [] };

  constructor(private s: Scene) {}

  addParticle(tx: number, ty: number, text: string, icon?: IconId) {
    const p = iso(tx, ty);
    this.particles.push({ x: p.x + (Math.random() - 0.5) * 16, y: p.y - LAND_H - 30, text, icon, born: this.s.now });
  }

  drawStatusIcons(t: number) {
    const { game } = this.s;
    const muse = game.boons.events.inspired?.id;
    const far = this.s.cam.zoom < ZONES.belowZoom;
    for (const b of game.buildings) {
      if (b.status !== 'ok') {
        if (!far) this.badge(b, t, STATUS_ICON[b.status]);
      } else if (b.id === muse) this.badge(b, t, 'mask');
    }
    if (far) for (const z of this.zoneBadges(t)) this.badge(z.building, t, z.icon, z.count, ZONE_BADGE_R / this.s.cam.zoom);
  }

  private zoneBadges(t: number) {
    if (t - this.zones.at >= ZONES.refresh) this.zones = { at: t, badges: gatherByZone(this.s.game.buildings) };
    return this.zones.badges;
  }

  /** A round badge bobbing over a building, with a number when it stands for several. */
  private badge(b: Building, t: number, icon: IconId, count = 1, r = BADGE_R) {
    const { ctx } = this.s;
    const p = iso(b.x, b.y);
    const y = p.y - LAND_H - 46 + Math.sin(t * 3 + b.id) * 2;
    if (!inView(this.s, p.x, y, r, r, r * 2)) return;
    ctx.beginPath();
    ctx.arc(p.x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8ec';
    ctx.fill();
    ctx.strokeStyle = 'rgba(58,44,37,0.5)';
    ctx.lineWidth = r / BADGE_R;
    ctx.stroke();
    const img = iconImage(icon);
    if (img.complete) ctx.drawImage(img, p.x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5);
    if (count > 1) this.badgeCount(p.x + r * 0.85, y + r * 0.7, r, count);
  }

  /** How many buildings a badge of radius `r` stands for, written at its lower right. */
  private badgeCount(x: number, y: number, r: number, count: number) {
    const { ctx } = this.s;
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.font = `bold ${r * 1.15}px ui-rounded, system-ui, sans-serif`;
    ctx.lineWidth = r * 0.35;
    ctx.strokeStyle = '#fff8ec';
    ctx.strokeText(String(count), x, y + r * 0.4);
    ctx.fillStyle = '#3a2c25';
    ctx.fillText(String(count), x, y + r * 0.4);
  }

  /** Each rival island's name and stage, over its Agora, the same size on screen at any zoom. */
  drawRivalLabels() {
    const { ctx, game } = this.s;
    const px = 1 / this.s.cam.zoom;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const r of game.rivals.free) {
      const p = iso(r.x, r.y);
      const y = p.y - LAND_H - RIVAL_LABEL_RISE;
      if (!inView(this.s, p.x, y, 30, 30, 120)) continue;
      ctx.lineWidth = 3 * px;
      ctx.strokeStyle = 'rgba(40,30,20,0.6)';
      ctx.font = `bold ${15 * px}px ui-rounded, system-ui, sans-serif`;
      ctx.strokeText(r.name, p.x, y);
      ctx.fillStyle = '#fffbe8';
      ctx.fillText(r.name, p.x, y);
      const sub = `Rival ${STAGES[r.stage].name}`;
      ctx.font = `bold ${12 * px}px ui-rounded, system-ui, sans-serif`;
      ctx.strokeText(sub, p.x, y + 15 * px);
      ctx.fillStyle = '#f1dfc4';
      ctx.fillText(sub, p.x, y + 15 * px);
    }
  }

  /** An arrow hopping over a tree or rock the tutorial asks to click, the same size at any zoom. */
  drawPointer(tile: { x: number; y: number }, t: number) {
    const { ctx } = this.s;
    const p = iso(tile.x, tile.y);
    const { w, h, rise, hop } = POINTER;
    const k = 1 / this.s.cam.zoom;
    const tip = p.y - LAND_H - rise - Math.abs(Math.sin(t * 4)) * hop * k;
    ctx.beginPath();
    for (const [dx, dy] of [[0, 0], [w, -w], [w / 2, -w], [w / 2, -h], [-w / 2, -h], [-w / 2, -w], [-w, -w]]) ctx.lineTo(p.x + dx * k, tip + dy * k);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3 * k;
    ctx.strokeStyle = '#fff8ec';
    ctx.stroke();
    ctx.fillStyle = '#cf6a43';
    ctx.fill();
  }

  drawParticles(t: number) {
    const { ctx } = this.s;
    this.particles = this.particles.filter((p) => t - p.born < PARTICLE_LIFE);
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ui-rounded, system-ui, sans-serif';
    for (const p of this.particles) {
      const k = (t - p.born) / PARTICLE_LIFE;
      ctx.globalAlpha = 1 - k * k;
      const y = p.y - k * PARTICLE_RISE;
      const tw = p.text ? ctx.measureText(p.text).width : 0;
      const x = p.icon ? p.x - 7 : p.x;
      if (p.text) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(40,30,20,0.6)';
        ctx.strokeText(p.text, x, y);
        ctx.fillStyle = '#fffbe8';
        ctx.fillText(p.text, x, y);
      }
      if (p.icon) {
        const img = iconImage(p.icon);
        if (img.complete) ctx.drawImage(img, x + tw / 2 + 1, y - 12, 15, 15);
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** One badge for each zone with buildings in trouble. */
function gatherByZone(buildings: Building[]): ZoneBadge[] {
  const zones = new Map<string, Map<IconId, Building[]>>();
  for (const b of buildings) {
    if (b.status === 'ok') continue;
    const key = `${Math.floor(b.x / ZONES.tiles)},${Math.floor(b.y / ZONES.tiles)}`;
    const zone = zones.get(key) ?? new Map<IconId, Building[]>();
    const icon = STATUS_ICON[b.status];
    zones.set(key, zone.set(icon, [...(zone.get(icon) ?? []), b]));
  }
  return Array.from(zones.values(), (zone) => {
    const [icon, list] = [...zone].reduce((a, b) => (b[1].length > a[1].length ? b : a));
    return { building: nearestMiddle(list), icon, count: list.length };
  });
}

/** The building closest to the middle of its zone. */
function nearestMiddle(list: Building[]) {
  const off = (v: number) => (v % ZONES.tiles) - (ZONES.tiles - 1) / 2;
  const far = (b: Building) => Math.hypot(off(b.x), off(b.y));
  return list.reduce((a, b) => (far(b) < far(a) ? b : a));
}
