import { Container, Sprite } from 'pixi.js';
import { CONFIG } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import type { Player } from '../entities/Player';
import { textures } from '../gfx/textures';

export interface ShotStyle {
  speed: number;
  damage: number;
  color: number;
  radius: number;
  /** Qui a tiré (pour la cause de la défaite). */
  cause: 'shot' | 'boss';
  bossName?: string;
}

class Shot {
  readonly sprite = new Sprite(textures().dot);
  readonly core = new Sprite(textures().dot);
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  life = 0;
  radius = 0;
  kind: ShotStyle | null = null;

  constructor(layer: Container) {
    for (const s of [this.sprite, this.core]) {
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.visible = false;
      layer.addChild(s);
    }
  }

  style(color: number, radius: number): void {
    const size = radius * 5;
    this.radius = radius;
    this.sprite.tint = color;
    this.sprite.scale.set(size / this.sprite.texture.width);
    this.core.scale.set((size * 0.35) / this.core.texture.width);
  }

  show(v: boolean): void {
    this.sprite.visible = this.core.visible = v;
  }
}

/** Projectiles ennemis (tireurs et boss). */
export class EnemyShots {
  readonly layer = new Container();
  private readonly active: Shot[] = [];
  private readonly pool: Pool<Shot>;

  constructor() {
    this.pool = new Pool(() => new Shot(this.layer), CONFIG.pools.enemyShots);
  }

  fire(x: number, y: number, angle: number, style: ShotStyle): void {
    const s = this.pool.acquire();
    s.x = x;
    s.y = y;
    s.vx = Math.cos(angle) * style.speed;
    s.vy = Math.sin(angle) * style.speed;
    s.life = CONFIG.enemies.shooter.shotLifetime;
    s.kind = style;
    s.style(style.color, style.radius);
    s.show(true);
    this.active.push(s);
  }

  /** Déplace les tirs ; `onHit` est appelé quand un tir touche le joueur. */
  update(dt: number, player: Player | null, onHit: (style: ShotStyle) => void): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const s = this.active[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.sprite.position.set(s.x, s.y);
      s.core.position.set(s.x, s.y);
      const r = s.radius + (player?.radius ?? 0);
      const hit = player !== null && (s.x - player.x) ** 2 + (s.y - player.y) ** 2 < r * r;
      if (hit) onHit(s.kind!);
      if (hit || s.life <= 0) {
        s.show(false);
        this.pool.release(s);
        swapRemove(this.active, i);
      }
    }
  }

  clear(): void {
    for (const s of this.active) {
      s.show(false);
      this.pool.release(s);
    }
    this.active.length = 0;
  }
}
