import { CONFIG } from '../config';
import type { Feedback } from '../core/Feedback';
import { rand } from '../core/math';
import { fxOptions } from './effects';
import type { Particles } from './Particles';

type Style = 'peony' | 'ring' | 'willow';

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Temps avant l'éclatement. */
  fuse: number;
  scale: number;
  color: number;
  target: Particles;
  alpha: number;
  trail: number;
}

interface Pending {
  delay: number;
  x: number;
  y: number;
  scale: number;
}

const pick = <T>(list: readonly T[]): T => list[(Math.random() * list.length) | 0];

/**
 * Feux d'artifice du mode Nouvel An (purement visuels : aucun effet sur le jeu,
 * le défi du jour reste donc identique pour tous).
 */
export class Fireworks {
  private readonly rockets: Rocket[] = [];
  private readonly pending: Pending[] = [];
  private ambientTimer = 1;

  constructor(
    /** Particules au premier plan (ennemis détruits). */
    private readonly front: Particles,
    /** Particules du ciel, derrière les ennemis (tirs décoratifs). */
    private readonly back: Particles,
    private readonly fx: Feedback,
  ) {}

  clear(): void {
    this.rockets.length = 0;
    this.pending.length = 0;
  }

  /** Un ennemi détruit éclate en bouquet ; les gros lancent d'abord une fusée. */
  enemy(x: number, y: number, radius: number): void {
    const scale = radius / 15;
    if (radius >= 24) this.launch(x, y, scale * 0.8, this.front, 1, 0.35);
    else this.burst(this.front, x, y, scale, 1);
  }

  /** Bouquet final : une salve de fusées autour du point (x, y). */
  finale(x: number, y: number): void {
    const { bursts, duration } = CONFIG.newYear.finale;
    this.burst(this.front, x, y, 3.5, 1);
    for (let i = 0; i < bursts; i++) {
      this.pending.push({ delay: (i / bursts) * duration + rand(0, 0.15), x: x + rand(-260, 260), y: y + rand(-200, 120), scale: rand(1.6, 2.8) });
    }
  }

  /**
   * Avance les fusées et les bouquets programmés.
   * (camX, camY, w, h) = zone visible, pour les tirs décoratifs du ciel.
   */
  update(dt: number, camX: number, camY: number, w: number, h: number, ambient: boolean, menu = false): void {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      p.delay -= dt;
      if (p.delay <= 0) {
        this.launch(p.x, p.y + 260, p.scale, this.front, 1, 0.45);
        this.pending.splice(i, 1);
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.fuse -= dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += 120 * dt;
      r.trail -= dt;
      if (r.trail <= 0) {
        r.trail = 0.016;
        r.target.emit({ kind: 'dot', x: r.x, y: r.y, vx: rand(-15, 15), vy: rand(10, 40), life: 0.35, size: 9, endSize: 2, color: 0xffe2a8, alpha: 0.8 * r.alpha });
      }
      if (r.fuse <= 0) {
        this.burst(r.target, r.x, r.y, r.scale, r.alpha);
        this.rockets.splice(i, 1);
      }
    }

    if (!ambient) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      const [a, b] = CONFIG.newYear.ambientEvery;
      // Derrière un menu, plus de feux, plus gros et plus vifs pour qu'on les voie à travers le voile.
      this.ambientTimer = rand(a, b) * (menu ? 0.6 : 1);
      // Fusée tirée du bas de l'écran, qui éclate dans la moitié haute.
      const x = camX + rand(-w * 0.48, w * 0.48);
      const y = camY + h * 0.55;
      const scale = rand(2.2, 3.6) * (menu ? 1.5 : 1);
      this.launch(x, y, scale, this.back, menu ? 1 : CONFIG.newYear.ambientAlpha, rand(0.8, 1.4));
    }
  }

  /** Lance une fusée qui monte puis éclate après `fuse` secondes. */
  private launch(x: number, y: number, scale: number, target: Particles, alpha: number, fuse: number): void {
    this.rockets.push({ x, y, vx: rand(-30, 30), vy: -rand(420, 560), fuse, scale, color: pick(CONFIG.newYear.palette), target, alpha, trail: 0 });
    if (target === this.front) this.fx.sfx('launch');
  }

  /** Un bouquet : flash, puis étincelles qui retombent en scintillant. */
  burst(p: Particles, x: number, y: number, scale: number, alpha: number): void {
    const cfg = CONFIG.newYear;
    const style: Style = pick(['peony', 'peony', 'ring', 'willow'] as const);
    const c1 = style === 'willow' ? 0xffd34d : pick(cfg.palette);
    const c2 = pick(cfg.palette);
    const flicker = fxOptions.flash >= 1; // pas de scintillement si les flashs sont réduits
    // Moins d'étincelles quand l'écran en est déjà plein (protège les performances).
    const room = Math.max(0.25, 1 - p.count / CONFIG.fx.maxParticles);
    const n = Math.round(cfg.burstSparks * Math.sqrt(scale) * room);
    const speed = 210 * Math.sqrt(scale);

    p.emit({ kind: 'dot', x, y, life: 0.18, size: 70 * scale, endSize: 20, color: 0xffffff, alpha: 0.8 * alpha * fxOptions.flash });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.08, 0.08);
      const v = style === 'ring' ? speed : speed * Math.sqrt(Math.random());
      const color = i % 2 ? c1 : c2;
      p.emit({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: style === 'willow' ? rand(1.3, 1.9) : rand(0.8, 1.2),
        size: rand(10, 15),
        endSize: 3,
        color,
        drag: style === 'willow' ? 2.2 : 1.6,
        gravity: style === 'willow' ? cfg.gravity * 1.3 : cfg.gravity,
        alpha,
        flicker: flicker && i % 3 === 0,
      });
    }
    // Paillettes qui scintillent en retombant.
    for (let i = 0; i < n / 3; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(20, speed * 0.7);
      p.emit({
        kind: 'dot',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: rand(1, 1.6),
        size: rand(8, 13),
        endSize: 3,
        color: 0xfff2c4,
        drag: 2,
        gravity: cfg.gravity * 0.6,
        alpha: 0.9 * alpha,
        flicker,
      });
    }
    if (p === this.front) this.fx.sfx('firework');
  }
}
