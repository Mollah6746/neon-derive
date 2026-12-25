import { Graphics } from 'pixi.js';
import { rand } from '../core/math';

interface Beam {
  /** Points de la ligne brisée : x0, y0, x1, y1, ... */
  points: number[];
  color: number;
  width: number;
  life: number;
  maxLife: number;
}

/** Rayons lumineux de courte durée (laser, éclairs), redessinés à chaque image. */
export class Beams {
  readonly view = new Graphics();
  private readonly beams: Beam[] = [];

  constructor() {
    this.view.blendMode = 'add';
  }

  /** Rayon droit de (x0, y0) à (x1, y1). */
  line(x0: number, y0: number, x1: number, y1: number, color: number, width: number, life: number): void {
    this.beams.push({ points: [x0, y0, x1, y1], color, width, life, maxLife: life });
  }

  /** Éclair en zigzag passant par les points donnés. */
  lightning(points: { x: number; y: number }[], color: number, width: number, life: number): void {
    const out: number[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(2, Math.round(len / 18));
      const nx = -(b.y - a.y) / (len || 1);
      const ny = (b.x - a.x) / (len || 1);
      for (let s = i === 0 ? 0 : 1; s <= steps; s++) {
        const t = s / steps;
        const jitter = s === 0 || s === steps ? 0 : rand(-12, 12);
        out.push(a.x + (b.x - a.x) * t + nx * jitter, a.y + (b.y - a.y) * t + ny * jitter);
      }
    }
    this.beams.push({ points: out, color, width, life, maxLife: life });
  }

  update(dt: number): void {
    const g = this.view;
    g.clear();
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.beams.splice(i, 1);
        continue;
      }
      const t = b.life / b.maxLife;
      const w = b.width * (0.4 + 0.6 * t);
      // Trois passes : halo large, corps coloré, cœur blanc.
      this.path(b.points);
      g.stroke({ width: w * 3, color: b.color, alpha: 0.18 * t, cap: 'round', join: 'round' });
      this.path(b.points);
      g.stroke({ width: w, color: b.color, alpha: 0.8 * t, cap: 'round', join: 'round' });
      this.path(b.points);
      g.stroke({ width: w * 0.35, color: 0xffffff, alpha: t, cap: 'round', join: 'round' });
    }
  }

  private path(p: number[]): void {
    const g = this.view;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  }

  clear(): void {
    this.beams.length = 0;
    this.view.clear();
  }
}
