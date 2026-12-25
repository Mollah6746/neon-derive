import { Container } from 'pixi.js';
import { CONFIG } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import { Bullet } from '../entities/Bullet';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { Enemies } from './Enemies';
import { hitSparks } from './effects';
import type { Particles } from './Particles';

/** Canon principal : tir automatique vers l'ennemi le plus proche. */
export class Weapon {
  readonly layer = new Container();
  readonly active: Bullet[] = [];
  private readonly pool: Pool<Bullet>;
  private readonly near: Enemy[] = [];
  private cooldown = 0;

  constructor() {
    this.pool = new Pool(() => new Bullet(this.layer), CONFIG.pools.bullets);
  }

  clear(): void {
    for (const b of this.active) {
      b.sprite.visible = false;
      this.pool.release(b);
    }
    this.active.length = 0;
    this.cooldown = 0;
  }

  private nearest(player: Player, enemies: Enemies): Enemy | null {
    let best: Enemy | null = null;
    let bestD2 = CONFIG.weapon.range * CONFIG.weapon.range;
    for (const e of enemies.active) {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  /**
   * Tire si possible puis déplace les projectiles.
   * `onKill` est appelé pour chaque ennemi détruit.
   */
  update(dt: number, player: Player, enemies: Enemies, particles: Particles, onKill: (e: Enemy) => void): void {
    const w = CONFIG.weapon;

    this.cooldown -= dt;
    if (player.alive && this.cooldown <= 0) {
      const target = this.nearest(player, enemies);
      if (target) {
        this.cooldown = 1 / w.fireRate;
        const angle = Math.atan2(target.y - player.y, target.x - player.x);
        const b = this.pool.acquire();
        b.init(player.x, player.y, angle, w.bulletSpeed, w.bulletLifetime, w.damage);
        this.active.push(b);
      }
    }

    const reach = w.bulletRadius + enemies.maxRadius;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const b = this.active[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.sprite.position.set(b.x, b.y);

      let hit: Enemy | null = null;
      for (const e of enemies.grid.query(b.x, b.y, reach, this.near)) {
        if (e.hp <= 0) continue;
        const r = e.radius + w.bulletRadius;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < r * r) {
          hit = e;
          break;
        }
      }

      if (hit) {
        const angle = Math.atan2(b.vy, b.vx);
        hit.hp -= b.damage;
        hit.flash = CONFIG.enemies.hitFlashTime;
        hit.kx += Math.cos(angle) * w.knockback;
        hit.ky += Math.sin(angle) * w.knockback;
        hitSparks(particles, b.x, b.y, angle + Math.PI, hit.color);
        if (hit.hp <= 0) onKill(hit);
      }

      if (hit || b.life <= 0) {
        b.sprite.visible = false;
        this.pool.release(b);
        swapRemove(this.active, i);
      }
    }
  }
}
