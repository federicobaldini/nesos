// Synthesized sound effects for gathering, building, coins, stage-ups, raids and the interface.
import { noiseHit, pluck, tone, warHorn, type Rig } from './instruments';

export type Sfx = 'chop' | 'stone' | 'rustle' | 'build' | 'road' | 'demolish' | 'coin' | 'stage' | 'feast' | 'victory' | 'click' | 'error' | 'horn' | 'charge' | 'clash';

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A lyre note on the effects bus, without reverb. */
const chime = (rig: Rig, t: number, midi: number, gain: number) => pluck(rig, rig.sfx, t, midi, 0.6, gain, 4000, 0);

/** A low war drum on the effects bus. */
function drum(rig: Rig, t: number, gain: number) {
  tone(rig, t, 'sine', 95, 48, 0.35, gain);
  noiseHit(rig, rig.sfx, t, 0.07, gain * 0.4, 'lowpass', 700);
}

export function playSfx(rig: Rig, name: Sfx) {
  const t = rig.ctx.currentTime + 0.005;
  // a slight random pitch so repeated sounds don't feel mechanical
  const p = rand(0.92, 1.08);
  const bus = rig.sfx;
  switch (name) {
    case 'chop':
      noiseHit(rig, bus, t, 0.09, 0.5, 'bandpass', 1300 * p, 1.2);
      tone(rig, t, 'sine', 190 * p, 90, 0.12, 0.35);
      break;
    case 'stone':
      tone(rig, t, 'triangle', 1900 * p, 1850 * p, 0.12, 0.12);
      tone(rig, t + 0.01, 'triangle', 2750 * p, 2700 * p, 0.09, 0.08);
      noiseHit(rig, bus, t, 0.03, 0.3, 'highpass', 3000);
      break;
    case 'rustle':
      noiseHit(rig, bus, t, 0.16, 0.25, 'bandpass', 3200 * p, 0.8);
      tone(rig, t + 0.04, 'sine', 880 * p, 1320 * p, 0.08, 0.08);
      break;
    case 'build':
      tone(rig, t, 'sine', 120, 55, 0.22, 0.5);
      noiseHit(rig, bus, t, 0.06, 0.4, 'bandpass', 700, 2);
      noiseHit(rig, bus, t + 0.1, 0.06, 0.3, 'bandpass', 900, 2);
      break;
    case 'road':
      noiseHit(rig, bus, t, 0.05, 0.25, 'bandpass', 1100 * p, 1.5);
      tone(rig, t, 'sine', 300 * p, 200, 0.05, 0.12);
      break;
    case 'demolish':
      noiseHit(rig, bus, t, 0.35, 0.45, 'lowpass', 1800, 0.7, 150);
      tone(rig, t, 'sine', 90, 40, 0.3, 0.4);
      break;
    case 'coin':
      tone(rig, t, 'square', 1318, 1318, 0.07, 0.05);
      tone(rig, t + 0.07, 'triangle', 1760, 1760, 0.25, 0.12);
      break;
    case 'stage':
      // a rising arpeggio and a closing chord in G major, the brightest chord of the music's D Dorian
      [55, 59, 62, 67, 71, 74].forEach((m, i) => chime(rig, t + i * 0.09, m, 0.2));
      [79, 83, 86].forEach((m, i) => chime(rig, t + 0.6 + i * 0.03, m, 0.1));
      break;
    case 'victory':
      // horns in fifths under a long rising run of the lyre, closing on the music's bright G major
      warHorn(rig, t, 43, 0.9, 0.06);
      warHorn(rig, t + 0.9, 50, 1.6, 0.06);
      [55, 59, 62, 67, 69, 71, 74, 79, 81, 83].forEach((m, i) => chime(rig, t + 0.3 + i * 0.11, m, 0.18));
      [67, 74, 79, 83, 86].forEach((m, i) => chime(rig, t + 1.6 + i * 0.04, m, 0.14));
      break;
    case 'feast':
      // a quick dance tune on the lyre over two beats of the drum, in the music's D Dorian
      [62, 65, 69, 67, 69, 72, 74].forEach((m, i) => chime(rig, t + i * 0.13, m, 0.17));
      [0, 0.39, 0.78].forEach((d) => drum(rig, t + d, 0.2));
      break;
    case 'click':
      tone(rig, t, 'sine', 900, 700, 0.035, 0.08);
      break;
    case 'horn':
      // a war horn sounding twice far off: a short call, then a long one rising a fifth
      warHorn(rig, t, 45, 0.55, 0.07);
      warHorn(rig, t + 0.7, 45, 0.5, 0.07);
      warHorn(rig, t + 1.15, 52, 1.1, 0.07);
      break;
    case 'charge':
      // war drums, then the horn sounding the charge
      [0, 0.22, 0.44].forEach((d, i) => drum(rig, t + d, i === 2 ? 0.5 : 0.35));
      warHorn(rig, t + 0.6, 52, 0.35, 0.08);
      warHorn(rig, t + 1, 57, 0.9, 0.08);
      break;
    case 'clash':
      // bronze on bronze: two bright inharmonic rings over a short scrape, and the thud of a shield
      tone(rig, t, 'triangle', 2300 * p, 2200 * p, 0.18, 0.035);
      tone(rig, t, 'triangle', 3570 * p, 3500 * p, 0.12, 0.025);
      noiseHit(rig, bus, t, 0.06, 0.12, 'bandpass', 4200 * p, 1.5);
      noiseHit(rig, bus, t, 0.09, 0.18, 'lowpass', 500, 0.8);
      break;
    case 'error':
      tone(rig, t, 'square', 220, 220, 0.07, 0.04);
      tone(rig, t + 0.08, 'square', 175, 175, 0.1, 0.04);
      break;
  }
}
