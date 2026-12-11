// Procedural audio: a generative ancient Greek soundtrack and synthesized sound effects.
// Everything is created at runtime with the Web Audio API; there are no audio files.

export type Sfx =
  | 'chop'
  | 'stone'
  | 'rustle'
  | 'build'
  | 'road'
  | 'demolish'
  | 'coin'
  | 'stage'
  | 'click'
  | 'error';

const midiToHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

interface Chord {
  bass: number;
  arp: number[];
  /** Melody notes that sound good over this chord (D Dorian). */
  tones: number[];
}

// Modal, drone-based progression in D Dorian, in the spirit of a lyre and aulos.
const DM: Chord = { bass: 38, arp: [50, 57, 62, 65], tones: [62, 65, 69, 74, 64, 67] };
const C: Chord = { bass: 36, arp: [48, 55, 60, 64], tones: [60, 64, 67, 72, 62] };
const AM: Chord = { bass: 45, arp: [57, 60, 64, 69], tones: [64, 69, 72, 76, 71] };
const G: Chord = { bass: 43, arp: [55, 59, 62, 67], tones: [62, 67, 71, 74, 69] };
const SECTIONS: Chord[][] = [
  [DM, C, DM, AM],
  [DM, C, DM, AM],
  [DM, G, AM, DM],
];
const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 2, 1];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private nextTime = 0;
  private step = 0;
  private melody: (number | null)[] = [];

  /** 0 by day, 1 at night: the music grows sparser, softer and darker. */
  private night = 0;
  musicVolume = 0.5;
  sfxVolume = 0.7;

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem('isolotto-audio') ?? '{}');
      if (typeof s.music === 'number') this.musicVolume = s.music;
      if (typeof s.sfx === 'number') this.sfxVolume = s.sfx;
    } catch {
      /* ignore malformed settings */
    }
  }

  get started() {
    return !!this.ctx;
  }

  /** Must be called from a user gesture (browsers block autoplay). */
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.applyVolumes();

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Small generated hall reverb for the music.
    this.reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    this.reverb.buffer = ir;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(this.reverb).connect(this.musicBus);

    this.startWaves();
    this.startDrone();
    this.nextTime = ctx.currentTime + 0.2;
    this.timer = window.setInterval(() => this.schedule(), 25);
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
  setNight(n: number) {
    this.night = n;
  }
  private persist() {
    localStorage.setItem('isolotto-audio', JSON.stringify({ music: this.musicVolume, sfx: this.sfxVolume }));
  }
  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.musicVolume ** 2 * 0.8, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.sfxVolume ** 2, t, 0.05);
  }

  // ---------- music ----------
  private readonly bpm = 92;
  private get eighth() {
    return 60 / this.bpm / 2;
  }

  private schedule() {
    const ctx = this.ctx!;
    while (this.nextTime < ctx.currentTime + 0.15) {
      this.playStep(this.step, this.nextTime);
      // a touch of swing
      this.nextTime += this.eighth * (this.step % 2 ? 0.94 : 1.06);
      this.step++;
    }
  }

  private playStep(step: number, t: number) {
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const section = SECTIONS[Math.floor(bar / 4) % SECTIONS.length];
    const chord = section[bar % 4];

    if (inBar === 0) {
      this.bass(t, chord.bass, this.eighth * 3.5);
      this.pad(t, chord, this.eighth * 8);
      if (bar % 2 === 0) this.melody = this.makePhrase(chord, section[(bar + 1) % 4]);
    }
    if (inBar === 4) this.bass(t, chord.bass + 7, this.eighth * 3);
    const dark = 1 - this.night * 0.45;
    // at night the lyre only plucks on the beat and the drum barely whispers
    if (inBar % 2 === 0 || Math.random() > this.night)
      this.pluck(t, chord.arp[ARP_PATTERN[inBar]], this.eighth * 3, 0.1, 2200 * dark, 0.25 + this.night * 0.15);
    if (inBar === 0 || inBar === 5) this.frameDrum(t, 0.22 * (1 - this.night * 0.7));
    if (this.night < 0.5 && (inBar === 3 || (inBar === 7 && Math.random() < 0.5))) this.frameDrum(t, 0.08);

    const note = this.melody[(bar % 2) * 8 + inBar];
    if (note != null) {
      const held = this.melody[(bar % 2) * 8 + inBar + 1] === undefined || this.melody[(bar % 2) * 8 + inBar + 1] === null;
      if (held && Math.random() < 0.5) this.aulos(t, note, this.eighth * 2);
      else this.pluck(t, note, this.eighth * 3, 0.13, 2600 * dark, 0.35 + this.night * 0.15);
    }
  }

  /** A two-bar melodic phrase (16 eighth-note slots, null = rest). Every fourth phrase is silent. */
  private phraseCount = 0;
  private makePhrase(a: Chord, b: Chord): (number | null)[] {
    this.phraseCount++;
    const out: (number | null)[] = new Array(16).fill(null);
    if (this.phraseCount % 4 === 0) return out;
    const rhythms = [
      [0, 2, 3, 4, 6, 8, 10, 12],
      [0, 3, 4, 6, 8, 11, 12],
      [0, 1, 2, 4, 8, 9, 10, 12],
      [2, 3, 4, 6, 10, 11, 12],
    ];
    let prev = pick(a.tones);
    for (const slot of pick(rhythms)) {
      const tones = slot < 8 ? a.tones : b.tones;
      // prefer small steps for a singable line
      const sorted = [...tones].sort((x, y) => Math.abs(x - prev) - Math.abs(y - prev));
      prev = sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];
      out[slot] = prev;
    }
    return out;
  }

  private pluck(t: number, midi: number, dur: number, gain: number, bright: number, send: number) {
    const ctx = this.ctx!;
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
    g.connect(this.musicBus);
    const s = ctx.createGain();
    s.gain.value = send;
    g.connect(s).connect(this.reverbSend);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
  }

  /** Aulos-like double reed: buzzy, breathy and with a gentle vibrato. */
  private aulos(t: number, midi: number, dur: number) {
    const ctx = this.ctx!;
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
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    vib.start(t);
    vib.stop(t + dur * 1.15);
  }

  private bass(t: number, midi: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midiToHz(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private pad(t: number, chord: Chord, dur: number) {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.025 * (1 + this.night * 0.8), t + dur * 0.4);
    g.gain.linearRampToValueAtTime(0, t + dur * 1.05);
    lp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    for (const m of chord.arp.slice(0, 3)) {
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
  private frameDrum(t: number, gain: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.3);
    this.noiseHit(t, 0.05, gain * 0.25, 'lowpass', 900, this.musicBus);
  }

  /** Constant low drone on D and A under the whole piece. */
  private startDrone() {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.value = 0.025;
    lp.connect(g).connect(this.musicBus);
    for (const m of [38, 45]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = midiToHz(m);
      o.connect(lp);
      o.start();
    }
  }

  private startWaves() {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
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
    src.connect(lp).connect(g).connect(this.musicBus);
    src.start();
    lfo.start();
  }

  // ---------- sound effects ----------
  private noiseHit(
    t: number,
    dur: number,
    gain: number,
    type: BiquadFilterType,
    freq: number,
    dest: AudioNode,
    q = 1,
    freqEnd?: number,
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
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

  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private sfxPluck(t: number, midi: number, gain: number) {
    // route a music-style pluck to the sfx bus
    const bus = this.musicBus;
    this.musicBus = this.sfxBus;
    this.pluck(t, midi, 0.6, gain, 4000, 0);
    this.musicBus = bus;
  }

  play(name: Sfx) {
    const ctx = this.ctx;
    if (!ctx || this.sfxVolume <= 0) return;
    const t = ctx.currentTime + 0.005;
    const p = rand(0.92, 1.08);
    const bus = this.sfxBus;
    switch (name) {
      case 'chop':
        this.noiseHit(t, 0.09, 0.5, 'bandpass', 1300 * p, bus, 1.2);
        this.tone(t, 'sine', 190 * p, 90, 0.12, 0.35);
        break;
      case 'stone':
        this.tone(t, 'triangle', 1900 * p, 1850 * p, 0.12, 0.12);
        this.tone(t + 0.01, 'triangle', 2750 * p, 2700 * p, 0.09, 0.08);
        this.noiseHit(t, 0.03, 0.3, 'highpass', 3000, bus);
        break;
      case 'rustle':
        this.noiseHit(t, 0.16, 0.25, 'bandpass', 3200 * p, bus, 0.8);
        this.tone(t + 0.04, 'sine', 880 * p, 1320 * p, 0.08, 0.08);
        break;
      case 'build':
        this.tone(t, 'sine', 120, 55, 0.22, 0.5);
        this.noiseHit(t, 0.06, 0.4, 'bandpass', 700, bus, 2);
        this.noiseHit(t + 0.1, 0.06, 0.3, 'bandpass', 900, bus, 2);
        break;
      case 'road':
        this.noiseHit(t, 0.05, 0.25, 'bandpass', 1100 * p, bus, 1.5);
        this.tone(t, 'sine', 300 * p, 200, 0.05, 0.12);
        break;
      case 'demolish':
        this.noiseHit(t, 0.35, 0.45, 'lowpass', 1800, bus, 0.7, 150);
        this.tone(t, 'sine', 90, 40, 0.3, 0.4);
        break;
      case 'coin':
        this.tone(t, 'square', 1318, 1318, 0.07, 0.05);
        this.tone(t + 0.07, 'triangle', 1760, 1760, 0.25, 0.12);
        break;
      case 'stage':
        [57, 61, 64, 69, 73, 76].forEach((m, i) => this.sfxPluck(t + i * 0.09, m, 0.2));
        [81, 85, 88].forEach((m, i) => this.sfxPluck(t + 0.6 + i * 0.03, m, 0.1));
        break;
      case 'click':
        this.tone(t, 'sine', 900, 700, 0.035, 0.08);
        break;
      case 'error':
        this.tone(t, 'square', 220, 220, 0.07, 0.04);
        this.tone(t + 0.08, 'square', 175, 175, 0.1, 0.04);
        break;
    }
  }

  stop() {
    window.clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }
}

export const audio = new AudioEngine();
