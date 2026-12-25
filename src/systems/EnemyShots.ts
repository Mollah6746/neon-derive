import { Container, Sprite } from 'pixi.js';
import { CONFIG } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import type { Player } from '../entities/Player';
import { textures } from '../gfx/textures';

class Shot {
  readonly sprite = new Sprite(textures().dot);
  readonly core = new Sprite(textures().dot);
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  life = 0;

  constructor(layer: Container) {
    const size = CONFIG.enemies.shooter.shotRadius * 5;
    for (const s of [this.sprite, this.core]) {
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.visible = false;
      layer.addChild(s);
    }
    this.sprite.tint = CONFIG.colors.enemyShot;
    this.sprite.scale.set(size / this.sprite.texture.width);
    this.core.scale.set((size * 0.35) / this.core.texture.width);
  }

  show(v: boolean): void {
    this.sprite.visible = this.core.visible = v;
  }
}

/** Projectiles tirés par les ennemis « tireurs ». */
export class EnemyShots {
  readonly layer = new Container();
  private readonly active: Shot[] = [];
  private readonly pool: Pool<Shot>;

  constructor() {
    this.pool = new Pool(() => new Shot(this.layer), CONFIG.pools.enemyShots);
  }

  fire(x: number, y: number, angle: number): void {
    const cfg = CONFIG.enemies.shooter;
    const s = this.pool.acquire();
    s.x = x;
    s.y = y;
    s.vx = Math.cos(angle) * cfg.shotSpeed;
    s.vy = Math.sin(angle) * cfg.shotSpeed;
    s.life = cfg.shotLifetime;
    s.show(true);
    this.active.push(s);
  }

  /** Déplace les tirs ; `onHit` est appelé quand un tir touche le joueur. */
  update(dt: number, player: Player | null, onHit: () => void): void {
    const r = CONFIG.enemies.shooter.shotRadius + (player?.radius ?? 0);
    for (let i = this.active.length - 1; i >= 0; i--) {
      const s = this.active[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.sprite.position.set(s.x, s.y);
      s.core.position.set(s.x, s.y);
      const hit = player !== null && (s.x - player.x) ** 2 + (s.y - player.y) ** 2 < r * r;
      if (hit) onHit();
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
