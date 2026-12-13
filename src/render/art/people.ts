// Citizens, hoplites, sea raiders and the carriers (donkeys, ox carts, horses) that haul goods.
import { PAL, shade, poly, circle, type Ctx } from './primitives';

// ---------------- people ----------------

const TUNICS = [PAL.plaster, PAL.terracotta, PAL.aegean, PAL.ochre, PAL.olive, '#b9a1c9'];
const SKIN = ['#e9c39b', '#d6a57a', '#b98458'];
/** Distinct looks: every tunic with every skin tone (6 is a multiple of both list lengths). */
const PERSON_LOOKS = 6;
/** Stride or swing speed of each activity, in radians per second. */
const PACE = { walk: 10, work: 5, dance: 7, idle: 0 };
type PersonMode = keyof typeof PACE;
/** Cached citizens change pose this many times a second whatever their pace, so slow swings stay fluid too. */
const POSE_RATE = 30;
const TAU = Math.PI * 2;

/**
 * A citizen reduced to one of a few looks and poses: equal keys draw identical pixels,
 * so each pose is painted once. Draw it with the returned `t` and `variant`.
 */
export function personPose(t: number, variant: number, mode: PersonMode) {
  const look = variant % PERSON_LOOKS;
  const pace = PACE[mode];
  if (!pace) return { key: `${mode}|${look}`, t: 0, variant: look };
  const pose = snapPose(t, pace, look);
  return { key: `${mode}|${look}|${pose.index}`, t: pose.t, variant: look };
}

/** Snaps a swing of `pace` radians a second, shifted by `offset`, to one of a few poses: its index and the time that draws it. */
function snapPose(t: number, pace: number, offset: number) {
  const phase = (((t * pace + offset) % TAU) + TAU) % TAU;
  const poses = Math.ceil((POSE_RATE * TAU) / pace);
  const index = Math.floor((phase / TAU) * poses);
  return { index, t: ((index * TAU) / poses - offset) / pace };
}

/** A tiny citizen in a chiton. (x, y) is where the feet touch the ground. */
export function drawPerson(ctx: Ctx, x: number, y: number, t: number, variant: number, mode: PersonMode) {
  const step = mode === 'walk' ? Math.sin(t * PACE.walk + variant) * 1.6 : 0;
  const bob = mode === 'work' ? Math.abs(Math.sin(t * PACE.work + variant)) * 1.5 : mode === 'dance' ? Math.abs(Math.sin(t * PACE.dance + variant)) * 2.5 : 0;
  ctx.fillStyle = 'rgba(60,50,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y, 3, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4f3a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - 0.8, y - 3);
  ctx.lineTo(x - 0.8 + step, y);
  ctx.moveTo(x + 0.8, y - 3);
  ctx.lineTo(x + 0.8 - step, y);
  ctx.stroke();
  const top = y - 3 - bob;
  poly(ctx, [x - 2.6, top, x + 2.6, top, x + 1.7, top - 5.5, x - 1.7, top - 5.5], TUNICS[variant % TUNICS.length]);
  if (mode === 'work') {
    // raised arm with a tool
    const a = Math.sin(t * PACE.work + variant) * 0.8;
    ctx.strokeStyle = PAL.woodDark;
    ctx.beginPath();
    ctx.moveTo(x + 1.5, top - 4.5);
    ctx.lineTo(x + 4 + a, top - 7.5);
    ctx.stroke();
  }
  if (mode === 'dance') {
    // both arms up, swaying from side to side
    const sway = Math.sin(t * PACE.dance + variant) * 1.5;
    ctx.strokeStyle = SKIN[variant % SKIN.length];
    ctx.beginPath();
    ctx.moveTo(x - 1.6, top - 4.8);
    ctx.lineTo(x - 4 + sway, top - 9);
    ctx.moveTo(x + 1.6, top - 4.8);
    ctx.lineTo(x + 4 + sway, top - 9);
    ctx.stroke();
  }
  circle(ctx, x, top - 7.3, 1.9, SKIN[variant % SKIN.length]);
  hair(ctx, x, top - 7.3);
}

/** Dark hair on a citizen's head centred on (x, y). */
function hair(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = '#3a2c25';
  ctx.fillRect(x - 1.8, y - 2.1, 3.6, 1.3);
}

const HOPLITE_TUNIC = '#9e2f2a';
const BRONZE = '#c98b3c';
/** Spear thrusts per second while drilling or fighting, in radians. */
const DRILL_PACE = 3;
/** Strides per second of soldiers on the march, in radians: a quick, even step. */
const MARCH_PACE = 11;

/** What a soldier is doing: striking at the enemy (or drilling), or on the march. */
export type SoldierAction = 'fight' | 'march';
const SOLDIER_PACE: Record<SoldierAction, number> = { fight: DRILL_PACE, march: MARCH_PACE };

/** Soldiers share their poses: one per moment of each action serves every one of them. */
export function soldierPose(kind: 'hoplite' | 'raider', action: SoldierAction, t: number) {
  const pace = kind === 'raider' && action === 'fight' ? SWING_PACE : SOLDIER_PACE[action];
  const pose = snapPose(t, pace, 0);
  return { key: `${kind}|${action}|${pose.index}`, t: pose.t };
}

/** Legs apart in stride (or planted while fighting) and the body bobbing with each step; returns how high the hips stand. */
function legs(ctx: Ctx, x: number, y: number, t: number, action: SoldierAction, color: string) {
  const step = action === 'march' ? Math.sin(t * MARCH_PACE) * 1.7 : 0;
  const bob = action === 'march' ? Math.abs(Math.cos(t * MARCH_PACE)) * 0.8 : 0;
  ctx.fillStyle = 'rgba(60,50,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y, 3.2, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - 0.8, y - 3 - bob);
  ctx.lineTo(x - 1.2 + step, y);
  ctx.moveTo(x + 0.8, y - 3 - bob);
  ctx.lineTo(x + 1.2 - step, y);
  ctx.stroke();
  return y - bob;
}

/** A hoplite facing right, with crested helmet, round bronze shield and spear: thrusting it, or shouldered on the march. (x, y) is where the feet touch the ground. */
export function drawHoplite(ctx: Ctx, x: number, y0: number, t: number, action: SoldierAction) {
  const y = legs(ctx, x, y0, t, action, '#6b4f3a');
  const thrust = action === 'fight' ? Math.max(0, Math.sin(t * DRILL_PACE)) * 3 : 0;
  poly(ctx, [x - 2.6, y - 3, x + 2.6, y - 3, x + 1.7, y - 8.5, x - 1.7, y - 8.5], HOPLITE_TUNIC);
  ctx.strokeStyle = PAL.woodDark;
  ctx.beginPath();
  if (action === 'march') {
    ctx.moveTo(x + 2.2, y + 1);
    ctx.lineTo(x + 3.4, y - 18);
  } else {
    ctx.moveTo(x + 2.5 + thrust * 0.5, y - 1 - thrust * 0.3);
    ctx.lineTo(x + 6.5 + thrust, y - 17 - thrust * 0.3);
  }
  ctx.stroke();
  circle(ctx, x, y - 10.3, 1.9, BRONZE);
  poly(ctx, [x - 2, y - 12, x - 0.5, y - 13.8, x + 2.2, y - 12.6, x + 1, y - 11.6], HOPLITE_TUNIC);
  circle(ctx, x - 1.6, y - 5.5, 3, shade(BRONZE, 0.85));
  circle(ctx, x - 1.6, y - 5.5, 1.1, HOPLITE_TUNIC);
}

const RAIDER_TUNIC = '#3f3846';
const RAIDER_SKIN = '#b98458';
const WICKER = '#9a7a46';
/** Sword swings per second, in radians. */
const SWING_PACE = 7;

/** A sea raider facing left: feathered crown, wicker shield, sword swinging, or held high on the run. (x, y) is where the feet touch the ground. */
export function drawRaider(ctx: Ctx, x: number, y0: number, t: number, action: SoldierAction) {
  const y = legs(ctx, x, y0, t, action, shade(RAIDER_SKIN, 0.8));
  const swing = action === 'fight' ? Math.sin(t * SWING_PACE) : -0.6;
  poly(ctx, [x - 2.6, y - 2.6, x + 2.6, y - 2.6, x + 1.8, y - 8.5, x - 1.8, y - 8.5], RAIDER_TUNIC);
  const hx = x - 2.4;
  const hy = y - 7;
  ctx.strokeStyle = '#d9d4c8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx - 3 - swing * 2, hy - 5 + swing * 3);
  ctx.stroke();
  circle(ctx, x, y - 10.3, 1.9, RAIDER_SKIN);
  ctx.strokeStyle = '#efe6d2';
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(x + i * 1.1, y - 11.8);
    ctx.lineTo(x + i * 1.6, y - 14.4);
  }
  ctx.stroke();
  circle(ctx, x + 1.8, y - 5.5, 2.6, WICKER);
  circle(ctx, x + 1.8, y - 5.5, 0.9, shade(WICKER, 0.7));
}

/** A fallen soldier lying on his side, head to the left, his shield dropped beside him. (x, y) is the middle of the body on the ground. */
export function drawFallen(ctx: Ctx, x: number, y: number, kind: 'hoplite' | 'raider') {
  const tunic = kind === 'hoplite' ? HOPLITE_TUNIC : RAIDER_TUNIC;
  ctx.fillStyle = 'rgba(60,50,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y, 6, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = kind === 'hoplite' ? '#6b4f3a' : shade(RAIDER_SKIN, 0.8);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 1);
  ctx.lineTo(x + 5.5, y - 0.2);
  ctx.moveTo(x + 2, y - 1.6);
  ctx.lineTo(x + 5.2, y - 2);
  ctx.stroke();
  poly(ctx, [x - 3, y - 0.4, x + 2.4, y - 0.4, x + 2.4, y - 2.8, x - 3, y - 2.8], tunic);
  circle(ctx, x - 4.6, y - 1.6, 1.8, kind === 'hoplite' ? BRONZE : RAIDER_SKIN);
  const shield = kind === 'hoplite' ? shade(BRONZE, 0.85) : WICKER;
  ctx.fillStyle = shield;
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 2, 2.8, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------- carriers ----------------

/** Four-legged animal facing right, standing on (0, 0) of the current transform. */
function animal(ctx: Ctx, t: number, kind: 'donkey' | 'ox' | 'horse') {
  const look = {
    donkey: { body: '#8d8a86', len: 9, h: 7, leg: 4, head: 2.6, pace: 11 },
    ox: { body: '#8a5a3a', len: 11, h: 8, leg: 3.5, head: 3, pace: 7 },
    horse: { body: '#9a5b34', len: 11, h: 9.5, leg: 5, head: 2.8, pace: 14 },
  }[kind];
  const s = Math.sin(t * look.pace);
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0, look.len * 0.6, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shade(look.body, 0.7);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (const [lx, ph] of [
    [-look.len / 2 + 1.5, 1],
    [look.len / 2 - 1.5, -1],
  ]) {
    ctx.moveTo(lx, -look.leg);
    ctx.lineTo(lx + s * ph * 1.4, 0);
    ctx.moveTo(lx + 1, -look.leg);
    ctx.lineTo(lx + 1 - s * ph * 1.4, 0);
  }
  ctx.stroke();
  const top = -look.leg - (look.h - look.leg);
  ctx.beginPath();
  ctx.ellipse(0, (top - look.leg) / 2, look.len / 2, (look.h - look.leg) / 2 + 0.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = look.body;
  ctx.fill();
  // neck and head
  const hx = look.len / 2 + 1.5;
  const hy = top - 2 - (kind === 'horse' ? 2 : 0);
  poly(ctx, [look.len / 2 - 2.5, top + 0.5, look.len / 2 - 0.5, top + 2.5, hx + 1, hy + 1.5, hx - 1, hy - 1], look.body);
  ctx.beginPath();
  ctx.ellipse(hx + 1.2, hy + 0.6, look.head, look.head * 0.65, 0.5, 0, Math.PI * 2);
  ctx.fillStyle = look.body;
  ctx.fill();
  ctx.strokeStyle = shade(look.body, 0.65);
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (kind === 'donkey') {
    ctx.moveTo(hx - 0.5, hy - 1);
    ctx.lineTo(hx - 1.5, hy - 5);
    ctx.moveTo(hx + 0.5, hy - 1);
    ctx.lineTo(hx + 0.5, hy - 5);
  } else if (kind === 'ox') {
    ctx.strokeStyle = '#efe6d2';
    ctx.moveTo(hx - 1.5, hy - 1);
    ctx.quadraticCurveTo(hx - 2, hy - 4, hx, hy - 4.5);
    ctx.moveTo(hx + 0.5, hy - 1);
    ctx.quadraticCurveTo(hx + 1, hy - 4, hx + 3, hy - 4);
  } else {
    ctx.strokeStyle = '#3a2c25';
    ctx.lineWidth = 1.6;
    ctx.moveTo(look.len / 2 - 2, top);
    ctx.lineTo(hx - 1.5, hy - 1.5);
  }
  ctx.stroke();
  // tail
  ctx.strokeStyle = shade(look.body, 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-look.len / 2, top + 1);
  ctx.quadraticCurveTo(-look.len / 2 - 2, top + 3 + s, -look.len / 2 - 1.5, top + 5);
  ctx.stroke();
}

/** Two-wheeled cart facing right on (0, 0), with the cargo icon inside. */
function cart(ctx: Ctx, t: number, x: number, cargo: CanvasImageSource | null) {
  ctx.fillStyle = 'rgba(60,50,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, 0, 7, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 5, -5);
  ctx.lineTo(x + 12, -5.5);
  ctx.stroke();
  if (cargo) ctx.drawImage(cargo, x - 5, -15, 10, 10);
  poly(ctx, [x - 7, -9, x + 6, -9, x + 5, -4, x - 6, -4], PAL.wood);
  poly(ctx, [x - 7, -9, x + 6, -9, x + 6, -8, x - 7, -8], shade(PAL.wood, 1.2));
  circle(ctx, x - 1, -3.5, 3.5, PAL.woodDark);
  circle(ctx, x - 1, -3.5, 2.3, '#c9a774');
  ctx.strokeStyle = PAL.woodDark;
  ctx.lineWidth = 0.9;
  const a = t * 6 + x;
  ctx.beginPath();
  for (let i = 0; i < 2; i++) {
    const r = a + (i * Math.PI) / 2;
    ctx.moveTo(x - 1 - Math.cos(r) * 2.3, -3.5 - Math.sin(r) * 2.3);
    ctx.lineTo(x - 1 + Math.cos(r) * 2.3, -3.5 + Math.sin(r) * 2.3);
  }
  ctx.stroke();
}

/**
 * Someone hauling goods along a road. tier 0: porter with the load on the head,
 * 1: pack donkey led on foot, 2: ox cart, 3: horse cart. `flip` faces left.
 */
export function drawCarrier(ctx: Ctx, x: number, y: number, t: number, tier: number, variant: number, flip: boolean, cargo: CanvasImageSource | null) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  if (tier === 0) {
    drawPerson(ctx, 0, 0, t, variant, 'walk');
    if (cargo) ctx.drawImage(cargo, -4.5, -23, 9, 9);
  } else if (tier === 1) {
    animal(ctx, t, 'donkey');
    if (cargo) {
      ctx.drawImage(cargo, -4.5, -12, 9, 9);
      ctx.fillStyle = '#b29a6c';
      ctx.fillRect(-3.5, -6, 3, 4);
    }
    // ahead of the donkey, so that its head does not cover his
    drawPerson(ctx, 14, 1.5, t, variant, 'walk');
  } else {
    cart(ctx, t, -9, cargo);
    animal(ctx, t, tier === 2 ? 'ox' : 'horse');
    if (tier === 2) drawPerson(ctx, 16, 2, t, variant, 'walk');
    else {
      // driver sitting on the cart
      circle(ctx, -6, -14.5, 1.9, SKIN[variant % SKIN.length]);
      hair(ctx, -6, -14.5);
      poly(ctx, [-8.5, -9, -3.5, -9, -4.3, -13, -7.7, -13], TUNICS[variant % TUNICS.length]);
    }
  }
  ctx.restore();
}
