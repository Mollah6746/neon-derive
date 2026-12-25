import { CONFIG, atLevel } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import { Bullet } from '../entities/Bullet';
import type { Enemy } from '../entities/Enemy';
import { hitSparks } from '../systems/effects';
import { Weapon, type CombatContext } from './Weapon';

/** Canon : tir automatique vers l'ennemi le plus proche, en éventail aux niveaux élevés. */
export class Blaster extends Weapon {
  private readonly active: Bullet[] = [];
  private readonly pool: Pool<Bullet>;
  private readonly near: Enemy[] = [];
  private cooldown = 0;

  constructor() {
    super('blaster');
    this.pool = new Pool(() => new Bullet(this.layer), CONFIG.pools.bullets);
  }

  override reset(): void {
    super.reset();
    for (const b of this.active) {
      b.sprite.visible = false;
      this.pool.release(b);
    }
    this.active.length = 0;
    this.cooldown = 0;
  }

  update(dt: number, ctx: CombatContext): void {
    const cfg = CONFIG.weapons.blaster;
    const { player, enemies } = ctx;

    this.cooldown -= dt;
    if (player.alive && this.cooldown <= 0) {
      const target = enemies.nearest(player.x, player.y, cfg.range);
      if (target) {
        this.cooldown = 1 / (atLevel(cfg.fireRate, this.level) * ctx.stats.fireRateMult);
        const base = Math.atan2(target.y - player.y, target.x - player.x);
        ctx.fx.sfx('shoot');
        const n = atLevel(cfg.projectiles, this.level);
        for (let i = 0; i < n; i++) {
          const angle = base + (i - (n - 1) / 2) * cfg.spread;
          const b = this.pool.acquire();
          b.init(
            player.x,
            player.y,
            angle,
            cfg.bulletSpeed,
            cfg.bulletLifetime,
            atLevel(cfg.damage, this.level),
            atLevel(cfg.pierce, this.level),
          );
          this.active.push(b);
        }
      }
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const b = this.active[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.sprite.position.set(b.x, b.y);

      let spent = b.life <= 0;
      for (const e of enemies.query(b.x, b.y, cfg.bulletRadius, this.near)) {
        if (b.hits.has(e)) continue;
        b.hits.add(e);
        const angle = Math.atan2(b.vy, b.vx);
        hitSparks(ctx.particles, b.x, b.y, angle + Math.PI, e.color);
        ctx.damageEnemy(e, b.damage, 'blaster', angle, cfg.knockback);
        if (b.pierce-- <= 0) {
          spent = true;
          break;
        }
      }

      if (spent) {
        b.sprite.visible = false;
        this.pool.release(b);
        swapRemove(this.active, i);
      }
    }
  }
}
