import { CONFIG } from '../config';
import { rand } from '../core/math';
import type { Particles } from './Particles';

/**
 * flash : intensité des flashs blancs (réduite par l'option « Réduire les flashs »).
 * particles : part des particules gardées (baissée automatiquement sur un téléphone peu fluide).
 */
export const fxOptions = { flash: 1, particles: 1 };

/** Explosion néon : flash, onde de choc, étincelles et braises. `scale` agrandit le tout. */
export function explode(p: Particles, x: number, y: number, color: number, scale = 1): void {
  p.emit({ kind: 'dot', x, y, life: 0.14, size: 90 * scale, endSize: 30 * scale, color: 0xffffff, alpha: 0.9 * fxOptions.flash });
  p.emit({ kind: 'ring', x, y, life: 0.35, size: 16 * scale, endSize: 120 * scale, color });

  const n = Math.round(CONFIG.fx.explosionSparks * scale);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(CONFIG.fx.explosionSpeedMin, CONFIG.fx.explosionSpeedMax) * Math.sqrt(scale);
    p.emit({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rand(0.3, 0.7),
      size: rand(8, 14),
      color: i % 4 === 0 ? 0xffffff : color,
      drag: 3.5,
    });
  }
  for (let i = 0; i < 6 * scale; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(20, 120);
    p.emit({
      kind: 'dot',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rand(0.5, 1.0),
      size: rand(14, 26),
      color,
      drag: 2,
      alpha: 0.7,
    });
  }
}

/** Petites étincelles à l'impact d'un projectile, projetées dans la direction `angle`. */
export function hitSparks(p: Particles, x: number, y: number, angle: number, color: number): void {
  for (let i = 0; i < CONFIG.fx.hitSparks; i++) {
    const a = angle + rand(-0.7, 0.7);
    const v = rand(150, 320);
    p.emit({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rand(0.12, 0.25),
      size: rand(6, 10),
      color: i === 0 ? 0xffffff : color,
      drag: 6,
    });
  }
}
