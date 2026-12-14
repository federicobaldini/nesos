// Renderer: owns the canvas and camera, maps screen points to tiles, and runs the render layers in order each frame.
import type { BuildingId, Tool } from '../game/defs';
import type { Game } from '../game/game';
import type { Building } from '../game/types';
import { CENTER, SIZE } from '../game/island';
import type { IconId } from '../ui/icons';
import { HH, HW } from './art/primitives';
import { drawCursor } from './cursor';
import { daylight } from './daylight';
import { drawSunAndVignette, drawTimeOfDay } from './lighting';
import { MoodView } from './moodView';
import { drawMoodLabel } from './moodZone';
import { quality } from './quality';
import { ObjectLayer } from './objects';
import { Overlays } from './overlays';
import { Terrain } from './terrain';
import { Water } from './water';
import { LAND_H, clamp, iso, type Scene } from './view';

/** The camera can travel this many tiles past each rival island's centre. */
const RIVAL_VIEW_REACH = 12;
/** Clickable area of a tall sprite (tree, building) around its tile, in world pixels. */
const SPRITE_HIT = { halfWidth: 16, above: 40, below: 8 };

/** The victory picture: its width in pixels, the share of the frame the island fills, room for the buildings at its top, and seconds ahead it is taken, when nothing is still popping up. */
const PORTRAIT = { width: 960, fill: 0.94, above: 60, settle: 2 };

export class Renderer implements Scene {
  readonly ctx: CanvasRenderingContext2D;
  cam = { x: 0, y: 0, zoom: 1.5 };
  hover: { x: number; y: number } | null = null;
  ghost: Tool | null = null;
  selected: Building | null = null;
  highlight = new Set<BuildingId>();
  moodView = false;
  /** Tile the tutorial points at. */
  marked: { x: number; y: number } | null = null;
  now = 0;
  islandNow = 0;
  lag = 0;
  readonly lift = new Float32Array(SIZE * SIZE);
  w = 0;
  h = 0;
  dpr = 1;
  readonly view = { x0: 0, y0: 0, x1: 0, y1: 0 };

  private water: Water;
  private terrain: Terrain;
  private seaGradient: { h: number; fill: CanvasGradient } | null = null;
  private objects: ObjectLayer;
  private overlays: Overlays;
  private moods: MoodView;

  constructor(
    private canvas: HTMLCanvasElement,
    readonly game: Game,
  ) {
    this.ctx = canvas.getContext('2d')!;
    const c = iso(CENTER, CENTER);
    this.cam.x = c.x;
    this.cam.y = c.y;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.water = new Water(this);
    this.terrain = new Terrain(this);
    this.objects = new ObjectLayer(this);
    this.overlays = new Overlays(this);
    this.moods = new MoodView(this);
  }

  resize() {
    this.dpr = quality.ratio();
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  // ---------- effects ----------
  addParticle(tx: number, ty: number, text: string, icon?: IconId) {
    this.overlays.addParticle(tx, ty, text, icon);
  }
  wobbleTile(tx: number, ty: number) {
    this.objects.wobbleTile(tx, ty);
  }
  popBuilding(b: Building) {
    this.objects.popBuilding(b);
  }
  /** Another island is in view, before a new game starts. */
  onNewLand() {
    this.water.computeShallow();
  }
  onStageUp(from: number) {
    this.terrain.onStageUp(from);
    this.water.computeShallow();
  }

  // ---------- coordinates ----------
  screenToWorld(sx: number, sy: number) {
    return {
      x: (sx - this.w / 2) / this.cam.zoom + this.cam.x,
      y: (sy - this.h / 2) / this.cam.zoom + this.cam.y,
    };
  }
  pickTile(sx: number, sy: number) {
    const p = this.screenToWorld(sx, sy);
    const wy = p.y + LAND_H;
    return {
      x: Math.round((p.x / HW + wy / HH) / 2),
      y: Math.round((wy / HH - p.x / HW) / 2),
    };
  }
  /** Like pickTile, but tall objects (trees, buildings) can be clicked on their sprite. */
  pick(sx: number, sy: number) {
    const base = this.pickTile(sx, sy);
    const p = this.screenToWorld(sx, sy);
    const g = this.game;
    let best: { x: number; y: number } | null = null;
    let bestDepth = -Infinity;
    for (let dy = 0; dy <= 2; dy++)
      for (let dx = 0; dx <= 2; dx++) {
        const tx = base.x + dx;
        const ty = base.y + dy;
        if (!g.isActive(tx, ty) || (!g.tileAt(tx, ty)!.node && !g.buildingAt(tx, ty))) continue;
        const c = iso(tx, ty);
        const gy = c.y - LAND_H;
        const inside = Math.abs(p.x - c.x) < SPRITE_HIT.halfWidth && p.y > gy - SPRITE_HIT.above && p.y < gy + SPRITE_HIT.below;
        if (inside && tx + ty > bestDepth) {
          bestDepth = tx + ty;
          best = { x: tx, y: ty };
        }
      }
    return best ?? base;
  }

  /** Centre the camera on a tile. */
  lookAt(x: number, y: number) {
    const p = iso(x, y);
    Object.assign(this.cam, { x: p.x, y: p.y - LAND_H });
    this.clampCamera();
  }

  /** The camera stays over the map and the rival islands around it. */
  clampCamera() {
    const b = this.bounds();
    this.cam.x = clamp(this.cam.x, b.x0, b.x1);
    this.cam.y = clamp(this.cam.y, b.y0, b.y1);
  }

  private bounds() {
    const reach = RIVAL_VIEW_REACH;
    const around = (x: number, y: number) => [iso(x - reach, y + reach), iso(x + reach, y - reach), iso(x - reach, y - reach), iso(x + reach, y + reach)];
    const pts = [iso(0, SIZE), iso(SIZE, 0), iso(0, 0), iso(SIZE, SIZE), ...this.game.rivals.list.flatMap((r) => around(r.x, r.y))];
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }

  /** The whole island in one picture, without cursors or badges: for the victory screen. */
  portrait(): HTMLCanvasElement {
    const cam = { ...this.cam };
    const { now, islandNow } = this;
    const land = this.game.tiles.filter((t) => this.game.isActive(t.x, t.y)).map((t) => iso(t.x, t.y));
    const [x0, x1] = [Math.min(...land.map((p) => p.x)), Math.max(...land.map((p) => p.x))];
    const [y0, y1] = [Math.min(...land.map((p) => p.y)) - PORTRAIT.above, Math.max(...land.map((p) => p.y))];
    const zoom = Math.min(this.w / (x1 - x0), this.h / (y1 - y0)) * PORTRAIT.fill;
    Object.assign(this.cam, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom });
    this.drawWorld(now + PORTRAIT.settle, islandNow, 0);
    const picture = document.createElement('canvas');
    picture.width = PORTRAIT.width;
    picture.height = Math.round((PORTRAIT.width * this.h) / this.w);
    picture.getContext('2d')!.drawImage(this.canvas, 0, 0, picture.width, picture.height);
    Object.assign(this.cam, cam);
    this.draw(now, islandNow, 0);
    return picture;
  }

  // ---------- drawing ----------
  draw(t: number, islandTime: number, lag: number) {
    const light = this.drawWorld(t, islandTime, lag, () => {
      this.moods.drawGround();
      drawCursor(this);
    });
    this.applyCamera();
    // the cottages' marks take the place of the status badges, which would cover them
    if (this.moodView) this.moods.drawMarks();
    else this.overlays.drawStatusIcons(t);
    this.overlays.drawRivalLabels();
    drawMoodLabel(this);
    if (this.marked) this.overlays.drawPointer(this.marked, t);
    this.overlays.drawParticles(t);
    drawSunAndVignette(this, light);
  }

  /** Sea, land and everything standing on it, in the light of the hour; `marks` goes on the ground, under the buildings. */
  private drawWorld(t: number, islandTime: number, lag: number, marks = () => {}) {
    this.now = t;
    this.islandNow = islandTime;
    this.lag = lag;
    const light = daylight.sample();
    this.drawSeaBackground();
    this.applyCamera();
    this.updateView();
    this.water.draw(t, light.night);
    this.terrain.draw(t);
    marks();
    this.objects.draw(islandTime);
    drawTimeOfDay(this, light, t);
    return light;
  }

  private drawSeaBackground() {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.seaGradient?.h !== this.h) {
      const fill = ctx.createLinearGradient(0, 0, 0, this.h);
      fill.addColorStop(0, '#2f9bcc');
      fill.addColorStop(1, '#1f78ad');
      this.seaGradient = { h: this.h, fill };
    }
    ctx.fillStyle = this.seaGradient.fill;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  private updateView() {
    const a = this.screenToWorld(0, 0);
    const b = this.screenToWorld(this.w, this.h);
    Object.assign(this.view, { x0: a.x, y0: a.y, x1: b.x, y1: b.y });
  }

  private applyCamera() {
    const z = this.cam.zoom;
    this.ctx.setTransform(this.dpr * z, 0, 0, this.dpr * z, this.dpr * (this.w / 2 - this.cam.x * z), this.dpr * (this.h / 2 - this.cam.y * z));
  }
}
