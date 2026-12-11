// Synthesized instruments (lyre, aulos, bass, pad, frame drum, war horn, drone, waves) and the noise and tone building blocks.

/** The audio graph every instrument plays into. */
export interface Rig {
  ctx: AudioContext;
  music: GainNode;
  sfx: GainNode;
  /** Send to the music's hall reverb. */
  reverb: GainNode;
  /** Two seconds of white noise, shared by every noisy sound. */
  noise: AudioBuffer;
}

export const midiToHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Plucked lyre string; `send` is how much of it goes to the reverb. */
export function pluck(rig: Rig, out: AudioNode, t: number, midi: number, dur: number, gain: number, bright: number, send: number) {
  const { ctx } = rig;
  const f = midiToHz(midi);
  const o1 = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  o1.type = 'triangle';
  o2.type = 'sawtooth';
  o1.frequency.value = f;
  o2.frequency.value = f * 1.003;
  const mix2 = ctx.createGain();
  mix2.gain.value = 0.35;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(bright, t);
  lp.frequency.exponentialRampToValueAtTime(400, t + dur * 0.7);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o1.connect(lp);
  o2.connect(mix2).connect(lp);
  lp.connect(g);
  g.connect(out);
  if (send > 0) {
    const s = ctx.createGain();
    s.gain.value = send;
    g.connect(s).connect(rig.reverb);
  }
  o1.start(t);
  o2.start(t);
  o1.stop(t + dur + 0.05);
  o2.stop(t + dur + 0.05);
}

/** Aulos-like double reed: buzzy, breathy and with a gentle vibrato. */
export function aulos(rig: Rig, t: number, midi: number, dur: number) {
  const { ctx } = rig;
  const f = midiToHz(midi);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = f * 3;
  bp.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.05, t + 0.08);
  g.gain.setValueAtTime(0.05, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur * 1.1);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5.2;
  const vibGain = ctx.createGain();
  vibGain.gain.value = f * 0.008;
  vib.connect(vibGain);
  for (const det of [0, 7]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = det;
    vibGain.connect(o.frequency);
    o.connect(bp);
    o.start(t);
    o.stop(t + dur * 1.15);
  }
  bp.connect(g);
  g.connect(rig.music);
  g.connect(rig.reverb);
  vib.start(t);
  vib.stop(t + dur * 1.15);
}

export function bass(rig: Rig, t: number, midi: number, dur: number) {
  const { ctx } = rig;
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.value = midiToHz(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.16, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(rig.music);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Soft detuned chord swelling in and out. */
export function pad(rig: Rig, t: number, notes: number[], dur: number, level: number) {
  const { ctx } = rig;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + dur * 0.4);
  g.gain.linearRampToValueAtTime(0, t + dur * 1.05);
  lp.connect(g);
  g.connect(rig.music);
  g.connect(rig.reverb);
  for (const m of notes) {
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiToHz(m);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur * 1.1);
    }
  }
}

/** Frame drum (tympanon): a soft low thump with a little skin noise. */
export function frameDrum(rig: Rig, t: number, gain: number) {
  const { ctx } = rig;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(58, t + 0.18);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  o.connect(g).connect(rig.music);
  o.start(t);
  o.stop(t + 0.3);
  noiseHit(rig, rig.music, t, 0.05, gain * 0.25, 'lowpass', 900);
}

/** Constant low drone on D and A under the whole piece. */
export function startDrone(rig: Rig) {
  const { ctx } = rig;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 500;
  const g = ctx.createGain();
  g.gain.value = 0.025;
  lp.connect(g).connect(rig.music);
  for (const m of [38, 45]) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midiToHz(m);
    o.connect(lp);
    o.start();
  }
}

/** Filtered noise slowly swelling like waves on the shore. */
export function startWaves(rig: Rig) {
  const { ctx } = rig;
  const src = ctx.createBufferSource();
  src.buffer = rig.noise;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.035;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(lp).connect(g).connect(rig.music);
  src.start();
  lfo.start();
}

/** A short burst of filtered noise; `freqEnd` sweeps the filter. */
export function noiseHit(rig: Rig, dest: AudioNode, t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1, freqEnd?: number) {
  const { ctx } = rig;
  const src = ctx.createBufferSource();
  src.buffer = rig.noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random());
  src.stop(t + dur + 0.02);
}

/** A plain oscillator blip gliding from f0 to f1, on the sound effects bus. */
export function tone(rig: Rig, t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number) {
  const { ctx } = rig;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(rig.sfx);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Horn notes slide up into pitch from this many semitones below, over this many seconds, as a player's lips settle. */
const HORN_SCOOP = 1.5;
const HORN_SCOOP_TIME = 0.12;

/**
 * War horn on the effects bus: two slightly detuned saws through a low-pass that opens as the breath swells,
 * with a soft attack and release so it blows rather than buzzes, and a little of it in the hall reverb.
 */
export function warHorn(rig: Rig, t: number, midi: number, dur: number, gain: number) {
  const { ctx } = rig;
  const f = midiToHz(midi);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.2;
  lp.frequency.setValueAtTime(f * 1.5, t);
  lp.frequency.linearRampToValueAtTime(f * 5, t + 0.25);
  lp.frequency.linearRampToValueAtTime(f * 3, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.14);
  g.gain.setValueAtTime(gain, t + dur - 0.25);
  g.gain.linearRampToValueAtTime(0, t + dur);
  lp.connect(g).connect(rig.sfx);
  const send = ctx.createGain();
  send.gain.value = 0.25;
  g.connect(send).connect(rig.reverb);
  for (const detune of [-6, 6]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.detune.value = detune;
    o.frequency.setValueAtTime(f * 2 ** (-HORN_SCOOP / 12), t);
    o.frequency.exponentialRampToValueAtTime(f, t + HORN_SCOOP_TIME);
    o.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
