import { Container, Sprite, Texture } from 'pixi.js';
import { CONFIG } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import { textures } from '../gfx/textures';
import { fxOptions } from './effects';

export type ParticleKind = 'spark' | 'dot' | 'ring';

export interface ParticleSpec {
  kind: ParticleKind;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  /** Durée de vie en secondes. */
  life: number;
  /** Taille (px) au début et à la fin de la vie. */
  size: number;
  endSize?: number;
  color: number;
  /** Freinage (0 = aucun). */
  drag?: number;
  alpha?: number;
  /** Accélération vers le bas (px/s²), pour les retombées des feux d'artifice. */
  gravity?: number;
  /** Scintille (paillettes). */
  flicker?: boolean;
}

class Particle {
  readonly sprite = new Sprite();
  kind: ParticleKind = 'dot';
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  life = 0;
  maxLife = 1;
  size0 = 1;
  size1 = 0;
  drag = 0;
  alpha0 = 1;
  gravity = 0;
  flicker = false;

  constructor(layer: Container) {
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = 'add';
    this.sprite.visible = false;
    layer.addChild(this.sprite);
  }
}

/** Particules additives, toutes réutilisées via une réserve. */
export class Particles {
  readonly layer = new Container();
  private readonly active: Particle[] = [];
  private readonly pool: Pool<Particle>;
  private readonly tex: Record<ParticleKind, Texture>;

  constructor() {
    const t = textures();
    this.tex = { spark: t.spark, dot: t.dot, ring: t.ring };
    this.pool = new Pool(() => new Particle(this.layer), CONFIG.pools.particles);
  }

  get count(): number {
    return this.active.length;
  }

  /** Plafond actuel (réduit quand la qualité baisse). */
  get limit(): number {
    return CONFIG.fx.maxParticles * fxOptions.particles;
  }

  emit(s: ParticleSpec): void {
    if (this.active.length >= this.limit) return;
    // Qualité réduite : on saute une partie des étincelles (les ondes de choc restent).
    const q = fxOptions.particles;
    if (q < 1 && s.kind !== 'ring' && Math.random() > q) return;
    const p = this.pool.acquire();
    p.kind = s.kind;
    p.x = s.x;
    p.y = s.y;
    p.vx = s.vx ?? 0;
    p.vy = s.vy ?? 0;
    p.life = p.maxLife = s.life;
    p.size0 = s.size;
    p.size1 = s.endSize ?? 0;
    p.drag = s.drag ?? 0;
    p.alpha0 = s.alpha ?? 1;
    p.gravity = s.gravity ?? 0;
    p.flicker = s.flicker ?? false;
    p.sprite.texture = this.tex[s.kind];
    p.sprite.tint = s.color;
    p.sprite.visible = true;
    this.apply(p);
    this.active.push(p);
  }

  update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        this.pool.release(p);
        swapRemove(this.active, i);
        continue;
      }
      if (p.drag > 0) {
        const f = Math.exp(-p.drag * dt);
        p.vx *= f;
        p.vy *= f;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.apply(p);
    }
  }

  private apply(p: Particle): void {
    const t = p.life / p.maxLife; // 1 → 0
    const size = p.size1 + (p.size0 - p.size1) * t;
    const sp = p.sprite;
    sp.position.set(p.x, p.y);
    sp.alpha = p.alpha0 * (p.kind === 'ring' ? t : Math.min(1, t * 1.5)) * (p.flicker && Math.random() < 0.45 ? 0.2 : 1);
    const base = size / sp.texture.width;
    if (p.kind === 'spark') {
      // L'étincelle s'étire dans le sens de sa vitesse.
      const speed = Math.hypot(p.vx, p.vy);
      sp.rotation = Math.atan2(p.vy, p.vx);
      sp.scale.set(base * (1 + speed / 220), base * 2.2);
    } else {
      sp.scale.set(base);
    }
  }

  clear(): void {
    for (const p of this.active) {
      p.sprite.visible = false;
      this.pool.release(p);
    }
    this.active.length = 0;
  }
}
