// Generative soundtrack: a modal progression in D Dorian for lyre, aulos, bass and frame drum, sparser and darker at night.
import { aulos, bass, frameDrum, pad, pluck, type Rig } from './instruments';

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
/** Eighth-note slots of the melody in a two-bar phrase. */
const RHYTHMS = [
  [0, 2, 3, 4, 6, 8, 10, 12],
  [0, 3, 4, 6, 8, 11, 12],
  [0, 1, 2, 4, 8, 9, 10, 12],
  [2, 3, 4, 6, 10, 11, 12],
];
const BPM = 92;
const EIGHTH = 60 / BPM / 2;
/** How far ahead notes are scheduled, in seconds. */
const LOOKAHEAD = 0.15;

const pick = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

export class Music {
  /** 0 by day, 1 at night: the music grows sparser, softer and darker. */
  night = 0;
  private nextTime: number;
  private step = 0;
  private melody: (number | null)[] = [];
  private phraseCount = 0;

  constructor(private rig: Rig) {
    this.nextTime = rig.ctx.currentTime + 0.2;
  }

  /** Schedule the notes due in the next moments; called on a short timer. */
  schedule() {
    while (this.nextTime < this.rig.ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      // a touch of swing
      this.nextTime += EIGHTH * (this.step % 2 ? 0.94 : 1.06);
      this.step++;
    }
  }

  private playStep(step: number, t: number) {
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const section = SECTIONS[Math.floor(bar / 4) % SECTIONS.length];
    const chord = section[bar % 4];
    const rig = this.rig;
    const night = this.night;
    const dark = 1 - night * 0.45;

    if (inBar === 0) {
      bass(rig, t, chord.bass, EIGHTH * 3.5);
      pad(rig, t, chord.arp.slice(0, 3), EIGHTH * 8, 0.025 * (1 + night * 0.8));
      if (bar % 2 === 0) this.melody = this.makePhrase(chord, section[(bar + 1) % 4]);
    }
    if (inBar === 4) bass(rig, t, chord.bass + 7, EIGHTH * 3);
    // at night the lyre only plucks on the beat and the drum barely whispers
    if (inBar % 2 === 0 || Math.random() > night) pluck(rig, rig.music, t, chord.arp[ARP_PATTERN[inBar]], EIGHTH * 3, 0.1, 2200 * dark, 0.25 + night * 0.15);
    if (inBar === 0 || inBar === 5) frameDrum(rig, t, 0.22 * (1 - night * 0.7));
    if (night < 0.5 && (inBar === 3 || (inBar === 7 && Math.random() < 0.5))) frameDrum(rig, t, 0.08);
    this.playMelody(bar, inBar, t, dark);
  }

  private playMelody(bar: number, inBar: number, t: number, dark: number) {
    const slot = (bar % 2) * 8 + inBar;
    const note = this.melody[slot];
    if (note == null) return;
    const held = this.melody[slot + 1] == null;
    if (held && Math.random() < 0.5) aulos(this.rig, t, note, EIGHTH * 2);
    else pluck(this.rig, this.rig.music, t, note, EIGHTH * 3, 0.13, 2600 * dark, 0.35 + this.night * 0.15);
  }

  /** A two-bar melodic phrase (16 eighth-note slots, null = rest). Every fourth phrase is silent. */
  private makePhrase(a: Chord, b: Chord): (number | null)[] {
    this.phraseCount++;
    const out: (number | null)[] = new Array(16).fill(null);
    if (this.phraseCount % 4 === 0) return out;
    let prev = pick(a.tones);
    for (const slot of pick(RHYTHMS)) {
      const tones = slot < 8 ? a.tones : b.tones;
      // prefer small steps for a singable line
      const sorted = [...tones].sort((x, y) => Math.abs(x - prev) - Math.abs(y - prev));
      prev = sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];
      out[slot] = prev;
    }
    return out;
  }
}
