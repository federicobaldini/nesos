// Audio engine: sets up the Web Audio graph, volumes and their saved settings, and runs the music and sound effects.
// Everything is synthesized at runtime; there are no audio files.
import { startDrone, startWaves, type Rig } from './instruments';
import { Music } from './music';
import { playSfx, type Sfx } from './sfx';

export type { Sfx };

const SETTINGS_KEY = 'isolotto-audio';
/** Milliseconds between music scheduling passes. */
const SCHEDULE_EVERY = 100;
const REVERB_SECONDS = 2.2;
/** Seconds between the clashes of arms heard from one battle, picked at random in this range: more battles, more often. */
const CLASH_GAP: [number, number] = [0.45, 1.1];

export class AudioEngine {
  private rig: Rig | null = null;
  private music: Music | null = null;
  private night = 0;
  private nextClash = 0;
  musicVolume = 0.5;
  sfxVolume = 0.7;

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
      if (typeof s.music === 'number') this.musicVolume = s.music;
      if (typeof s.sfx === 'number') this.sfxVolume = s.sfx;
    } catch {
      /* ignore malformed settings */
    }
  }

  /** Must be called from a user gesture (browsers block autoplay). */
  start() {
    if (this.rig) {
      this.updateRunning();
      return;
    }
    const rig = createRig();
    this.rig = rig;
    this.applyVolumes();
    startWaves(rig);
    startDrone(rig);
    this.music = new Music(rig);
    this.music.night = this.night;
    const music = this.music;
    window.setInterval(() => music.schedule(), SCHEDULE_EVERY);
    // the game stops drawing in a hidden tab; the synth stops too instead of running for nobody
    document.addEventListener('visibilitychange', () => this.updateRunning());
  }

  setMusicVolume(v: number) {
    this.musicVolume = v;
    this.applyVolumes();
    this.persist();
  }
  setSfxVolume(v: number) {
    this.sfxVolume = v;
    this.applyVolumes();
    this.persist();
  }
  /** 0 by day, 1 at night. */
  setNight(n: number) {
    this.night = n;
    if (this.music) this.music.night = n;
  }

  play(name: Sfx) {
    if (this.rig && this.sfxVolume > 0) playSfx(this.rig, name);
  }

  /** Clashes of arms while `battles` fights go on, `dt` seconds after the last call. */
  battle(battles: number, dt: number) {
    if (!battles) return;
    this.nextClash -= dt * battles;
    if (this.nextClash > 0) return;
    const [lo, hi] = CLASH_GAP;
    this.nextClash = lo + Math.random() * (hi - lo);
    this.play('clash');
  }

  private persist() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ music: this.musicVolume, sfx: this.sfxVolume }));
  }
  private applyVolumes() {
    if (!this.rig) return;
    const t = this.rig.ctx.currentTime;
    this.rig.music.gain.setTargetAtTime(this.musicVolume ** 2 * 0.8, t, 0.05);
    this.rig.sfx.gain.setTargetAtTime(this.sfxVolume ** 2, t, 0.05);
    this.updateRunning();
  }

  /** The synth runs only while it can be heard: muted or in a hidden tab it is suspended. */
  private updateRunning() {
    if (!this.rig) return;
    const silent = document.hidden || (this.musicVolume === 0 && this.sfxVolume === 0);
    void (silent ? this.rig.ctx.suspend() : this.rig.ctx.resume());
  }
}

/** Buses (music and effects into a compressed master), shared noise and a small generated hall reverb. */
function createRig(): Rig {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  const music = ctx.createGain();
  const sfx = ctx.createGain();
  music.connect(master);
  sfx.connect(master);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const convolver = ctx.createConvolver();
  const len = ctx.sampleRate * REVERB_SECONDS;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const ch = ir.getChannelData(c);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  convolver.buffer = ir;
  const reverb = ctx.createGain();
  reverb.gain.value = 0.35;
  reverb.connect(convolver).connect(music);
  return { ctx, music, sfx, reverb, noise };
}

export const audio = new AudioEngine();
