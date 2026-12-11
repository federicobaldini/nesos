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

export class Overlays {
  private particles: Particle[] = [];

  constructor(private s: Scene) {}

  addParticle(tx: number, ty: number, text: string, icon?: IconId) {
    const p = iso(tx, ty);
    this.particles.push({ x: p.x + (Math.random() - 0.5) * 16, y: p.y - LAND_H - 30, text, icon, born: this.s.now });
  }

  drawStatusIcons(t: number) {
    const { game } = this.s;
    const muse = game.boons.events.inspired?.id;
    for (const b of game.buildings) {
      if (b.status !== 'ok') this.badge(b, t, STATUS_ICON[b.status]);
      else if (b.id === muse) this.badge(b, t, 'mask');
    }
  }

  /** A round badge bobbing over a building. */
  private badge(b: Building, t: number, icon: IconId) {
    const { ctx } = this.s;
    const p = iso(b.x, b.y);
    const y = p.y - LAND_H - 46 + Math.sin(t * 3 + b.id) * 2;
    if (!inView(this.s, p.x, y, BADGE_R, BADGE_R)) return;
    ctx.beginPath();
    ctx.arc(p.x, y, BADGE_R, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8ec';
    ctx.fill();
    ctx.strokeStyle = 'rgba(58,44,37,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const img = iconImage(icon);
    if (img.complete) ctx.drawImage(img, p.x - 6, y - 6, 12, 12);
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
