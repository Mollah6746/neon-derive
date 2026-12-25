import { CONFIG } from '../config';
import type { AudioEngine } from './AudioEngine';

/**
 * Musique synthwave générée en direct : basse, batterie, nappes, arpèges.
 * Intensité 0 = menu (calme), 1 = partie, 2 = partie avancée, 3 = boss.
 */

// Progression la mineur – fa – do – sol (fondamentales en Hz, octave grave).
const ROOTS = [110, 87.31, 130.81, 98];
// Accords (demi-tons au-dessus de la fondamentale).
const CHORDS = [
  [0, 3, 7],
  [0, 4, 7],
  [0, 4, 7],
  [0, 4, 7],
];
const ARP = [0, 7, 12, 7, 3, 12, 15, 12];

const semi = (f: number, n: number): number => f * Math.pow(2, n / 12);

export class Music {
  private intensity = 0;
  private playing = false;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private bus: GainNode | null = null;

  constructor(private readonly engine: AudioEngine) {}

  setIntensity(level: number): void {
    this.intensity = level;
  }

  /** Démarre ou arrête la musique (fondu). */
  setPlaying(on: boolean): void {
    const ctx = this.engine.ctx;
    if (!ctx) return;
    if (!this.bus) {
      this.bus = ctx.createGain();
      this.bus.gain.value = 0;
      this.bus.connect(this.engine.musicBus);
    }
    if (on === this.playing) return;
    this.playing = on;
    this.bus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.3 : 0.15);
    if (on) {
      this.nextTime = ctx.currentTime + 0.05;
      // Ordonnanceur : programme les notes un peu à l'avance pour un tempo stable.
      this.timer ??= window.setInterval(() => this.schedule(), 25);
    }
  }

  private schedule(): void {
    const ctx = this.engine.ctx;
    if (!ctx || !this.bus || !this.playing) return;
    const sixteenth = 60 / CONFIG.audio.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += sixteenth;
      this.step = (this.step + 1) % 64; // 4 mesures de 16 doubles-croches
    }
  }

  private playStep(step: number, t: number): void {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const root = ROOTS[bar];
    const lvl = this.intensity;
    const sixteenth = 60 / CONFIG.audio.bpm / 4;

    // Nappe : un accord tenu par mesure.
    if (s === 0) for (const n of CHORDS[bar]) this.pad(semi(root * 2, n), t, sixteenth * 16);
    if (lvl >= 1) {
      // Basse en croches.
      if (s % 2 === 0) this.bass(s % 4 === 0 ? root : root * 2, t, sixteenth * 1.8);
      // Grosse caisse sur les temps, charleston à contretemps.
      if (s % 4 === 0) this.kick(t);
      if (s % 4 === 2) this.hat(t, 0.05);
    } else if (s % 8 === 0) {
      this.bass(root, t, sixteenth * 6);
    }
    if (lvl >= 2) {
      this.arp(semi(root * 4, ARP[s % 8] + CHORDS[bar][0]), t, sixteenth * 0.9);
      if (s % 2 === 1) this.hat(t, 0.025);
    }
    if (lvl >= 3 && (s === 4 || s === 12)) this.snare(t);
  }

  // ---------- Instruments ----------

  private voice(type: OscillatorType, f: number, t: number, dur: number, vol: number, cutoff: number, attack = 0.01): void {
    const ctx = this.engine.ctx!;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = f;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter).connect(g).connect(this.bus!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private pad(f: number, t: number, dur: number): void {
    this.voice('triangle', f, t, dur, 0.05, 1800, dur * 0.3);
    this.voice('sawtooth', f * 1.005, t, dur, 0.015, 900, dur * 0.4);
  }

  private bass(f: number, t: number, dur: number): void {
    this.voice('sawtooth', f, t, dur, 0.12, 380 + this.intensity * 120);
  }

  private arp(f: number, t: number, dur: number): void {
    this.voice('square', f, t, dur, 0.025, 2600);
  }

  private kick(t: number): void {
    const ctx = this.engine.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(g).connect(this.bus!);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  private noiseHit(t: number, dur: number, vol: number, type: BiquadFilterType, freq: number): void {
    const ctx = this.engine.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.engine.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.bus!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private hat(t: number, vol: number): void {
    this.noiseHit(t, 0.04, vol, 'highpass', 7000);
  }

  private snare(t: number): void {
    this.noiseHit(t, 0.18, 0.12, 'bandpass', 1800);
    this.voice('triangle', 190, t, 0.1, 0.06, 2000, 0.002);
  }
}
