import { Container, Sprite, Texture } from 'pixi.js';
import { CONFIG } from '../config';
import type { Settings } from './Settings';

/**
 * Sensations de jeu : tremblement d'écran, micro-pauses, ralentis, flashs.
 * Tout est calculé en temps réel (indépendant du ralenti lui-même).
 */
export class Juice {
  /** Décalage de caméra dû au tremblement. */
  offsetX = 0;
  offsetY = 0;
  private trauma = 0;
  private freezeTimer = 0;
  private slowScale = 1;
  private slowTimer = 0;
  private slowDuration = 0;
  private clock = 0;
  private readonly overlay = new Sprite(Texture.WHITE);

  constructor(
    stage: Container,
    private readonly settings: Settings,
  ) {
    this.overlay.alpha = 0;
    this.overlay.eventMode = 'none';
    stage.addChild(this.overlay);
  }

  shake(amount: number): void {
    const factor = this.settings.reduceShake ? CONFIG.juice.reducedShake : 1;
    this.trauma = Math.min(1, this.trauma + amount * factor);
  }

  freeze(seconds: number): void {
    this.freezeTimer = Math.max(this.freezeTimer, seconds);
  }

  slowmo(scale: number, seconds: number): void {
    this.slowScale = scale;
    this.slowTimer = this.slowDuration = seconds;
  }

  flash(color: number, alpha: number): void {
    const a = alpha * (this.settings.reduceFlashes ? CONFIG.juice.reducedFlash : 1);
    if (a < this.overlay.alpha) return;
    this.overlay.tint = color;
    this.overlay.alpha = a;
  }

  reset(): void {
    this.trauma = this.freezeTimer = this.slowTimer = 0;
    this.slowScale = 1;
    this.overlay.alpha = 0;
    this.offsetX = this.offsetY = 0;
  }

  /** Avance d'une image ; renvoie le facteur de vitesse du temps de jeu (0 = figé). */
  update(realDt: number, width: number, height: number): number {
    this.clock += realDt;

    // Tremblement : amplitude ∝ trauma², bruit lisse à base de sinus.
    this.trauma = Math.max(0, this.trauma - CONFIG.juice.shakeDecay * realDt);
    const amp = CONFIG.juice.maxShake * this.trauma * this.trauma;
    const t = this.clock;
    this.offsetX = amp * (Math.sin(t * 47.3) * 0.6 + Math.sin(t * 89.1 + 1.3) * 0.4);
    this.offsetY = amp * (Math.sin(t * 53.7 + 2.1) * 0.6 + Math.sin(t * 77.9 + 0.4) * 0.4);

    // Flash : s'estompe rapidement.
    this.overlay.width = width;
    this.overlay.height = height;
    this.overlay.alpha = Math.max(0, this.overlay.alpha - realDt * 2.5);

    if (this.freezeTimer > 0) {
      this.freezeTimer -= realDt;
      return 0;
    }
    if (this.slowTimer > 0) {
      this.slowTimer -= realDt;
      // Ralenti constant, puis retour progressif à la vitesse normale sur le dernier tiers.
      const k = Math.min(1, this.slowTimer / (this.slowDuration / 3));
      return 1 + (this.slowScale - 1) * Math.max(0, k);
    }
    return 1;
  }
}
