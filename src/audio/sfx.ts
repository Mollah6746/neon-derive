import type { AudioEngine } from './AudioEngine';

/** Tous les sons du jeu, synthétisés à la volée (aucun fichier). */
export type SfxName =
  | 'shoot'
  | 'hit'
  | 'pop'
  | 'boom'
  | 'laser'
  | 'zap'
  | 'missile'
  | 'shield'
  | 'hurt'
  | 'pickup'
  | 'levelup'
  | 'click'
  | 'alarm'
  | 'swarm'
  | 'bossShot'
  | 'dash'
  | 'bossDeath'
  | 'death'
  | 'launch'
  | 'firework';

/** Délai minimal entre deux lectures d'un même son (évite la bouillie sonore). */
const MIN_INTERVAL: Partial<Record<SfxName, number>> = {
  shoot: 0.06,
  hit: 0.035,
  pop: 0.04,
  boom: 0.07,
  pickup: 0.035,
  zap: 0.06,
  laser: 0.08,
  missile: 0.1,
  bossShot: 0.06,
  launch: 0.12,
  firework: 0.09,
};
const MAX_VOICES = 28;

export class Sfx {
  private readonly last = new Map<SfxName, number>();
  private voices = 0;
  /** Les gemmes ramassées à la suite montent en hauteur. */
  private pickupStep = 0;
  private lastPickup = 0;

  constructor(private readonly engine: AudioEngine) {}

  play(name: SfxName): void {
    const ctx = this.engine.ctx;
    if (!ctx || !this.engine.ready) return;
    const now = ctx.currentTime;
    const gap = MIN_INTERVAL[name];
    if (gap !== undefined && now - (this.last.get(name) ?? -1) < gap) return;
    if (this.voices >= MAX_VOICES && gap !== undefined) return;
    this.last.set(name, now);
    this.render(name, now);
  }

  // ---------- Briques de synthèse ----------

  private track(node: AudioScheduledSourceNode): void {
    this.voices++;
    node.onended = () => this.voices--;
  }

  /** Oscillateur avec glissement de fréquence et enveloppe percussive. */
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, attack = 0.004): void {
    const ctx = this.engine.ctx!;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.engine.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    this.track(osc);
  }

  /** Bruit filtré, avec balayage de la fréquence du filtre. */
  private noise(dur: number, vol: number, filter: BiquadFilterType, f0: number, f1: number, q = 1, at = 0): void {
    const ctx = this.engine.ctx!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.engine.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.engine.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
    this.track(src);
  }

  private render(name: SfxName, now: number): void {
    const v = (base: number) => base * (0.94 + Math.random() * 0.12); // légère variation
    switch (name) {
      case 'shoot':
        this.tone('square', v(900), 420, 0.06, 0.035);
        break;
      case 'hit':
        this.noise(0.04, 0.06, 'highpass', 2500, 1800);
        break;
      case 'pop':
        this.noise(0.16, 0.14, 'lowpass', 3200, 250);
        this.tone('sine', v(200), 60, 0.14, 0.12);
        break;
      case 'boom':
        this.noise(0.5, 0.3, 'lowpass', 2200, 90);
        this.tone('sine', v(130), 35, 0.45, 0.3);
        break;
      case 'laser':
        this.tone('sawtooth', v(1500), 180, 0.32, 0.07);
        this.tone('square', v(760), 90, 0.3, 0.04);
        break;
      case 'zap':
        for (let i = 0; i < 4; i++) this.noise(0.035, 0.09, 'bandpass', 1500 + Math.random() * 4000, 800, 6, i * 0.035);
        this.tone('sawtooth', v(2200), 500, 0.1, 0.03);
        break;
      case 'missile':
        this.noise(0.28, 0.05, 'bandpass', 600, 3500, 2);
        break;
      case 'shield':
        this.tone('sine', 1250, 620, 0.4, 0.14);
        this.tone('triangle', 1870, 930, 0.35, 0.07);
        this.noise(0.3, 0.15, 'lowpass', 1500, 100);
        break;
      case 'hurt':
        this.tone('square', 170, 55, 0.28, 0.16);
        this.noise(0.22, 0.2, 'lowpass', 1200, 80);
        break;
      case 'pickup': {
        if (now - this.lastPickup > 0.7) this.pickupStep = 0;
        this.lastPickup = now;
        const f = 880 * Math.pow(2, Math.min(this.pickupStep++, 14) / 12);
        this.tone('sine', f, f * 1.5, 0.07, 0.05);
        break;
      }
      case 'levelup':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.28, 0.1, i * 0.065));
        this.tone('sine', 262, 262, 0.5, 0.08, 0);
        break;
      case 'click':
        this.tone('triangle', 620, 940, 0.06, 0.07);
        break;
      case 'alarm':
        for (let i = 0; i < 4; i++) this.tone('square', i % 2 ? 330 : 440, i % 2 ? 320 : 430, 0.2, 0.08, i * 0.22, 0.02);
        break;
      case 'swarm':
        this.tone('sawtooth', 220, 440, 0.5, 0.05, 0, 0.1);
        this.noise(0.5, 0.06, 'bandpass', 400, 2400, 3);
        break;
      case 'bossShot':
        this.tone('square', v(320), 140, 0.12, 0.05);
        break;
      case 'dash':
        this.noise(0.55, 0.18, 'bandpass', 250, 2600, 1.5);
        this.tone('sawtooth', 90, 180, 0.5, 0.08);
        break;
      case 'bossDeath':
        this.noise(1.6, 0.45, 'lowpass', 3000, 40);
        this.tone('sine', 110, 25, 1.4, 0.45);
        this.tone('sawtooth', 420, 40, 1.6, 0.1);
        [784, 988, 1175, 1568].forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.07, 0.9 + i * 0.09));
        break;
      case 'launch':
        // Sifflet de fusée qui monte.
        this.tone('sine', v(700), 2400, 0.45, 0.035, 0, 0.05);
        this.noise(0.4, 0.04, 'bandpass', 1500, 5000, 4);
        break;
      case 'firework': {
        // Détonation sourde puis crépitement.
        this.noise(0.35, 0.16, 'lowpass', 1800, 120);
        this.tone('sine', v(150), 45, 0.3, 0.12);
        const n = 4 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) this.noise(0.03, 0.05, 'highpass', 4000 + Math.random() * 3000, 3000, 1, 0.12 + Math.random() * 0.5);
        break;
      }
      case 'death':
        this.noise(1.0, 0.4, 'lowpass', 2500, 50);
        this.tone('sawtooth', 320, 30, 1.2, 0.15);
        this.tone('sine', 140, 30, 0.9, 0.35);
        break;
    }
  }
}
