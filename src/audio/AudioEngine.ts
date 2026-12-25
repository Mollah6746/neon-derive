import { CONFIG } from '../config';

/**
 * Graphe audio commun : sons et musique → compresseur → sortie.
 * Le contexte audio ne peut démarrer qu'après une action du joueur (règle des navigateurs).
 */
export class AudioEngine {
  ctx: AudioContext | null = null;
  sfxBus!: GainNode;
  musicBus!: GainNode;
  noise!: AudioBuffer;
  private master!: GainNode;
  private muted = false;

  /** À appeler lors d'un clic ou d'une touche : crée ou réveille le contexte. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 6;
      comp.connect(ctx.destination);

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : CONFIG.audio.master;
      this.master.connect(comp);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = CONFIG.audio.sfx;
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = CONFIG.audio.music;
      this.musicBus.connect(this.master);

      // Bruit blanc réutilisé par tous les sons « souffle ».
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : CONFIG.audio.master, this.ctx.currentTime, 0.03);
  }
}
