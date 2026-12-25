import { Container, Sprite } from 'pixi.js';
import { CONFIG, atLevel } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import type { Enemy } from '../entities/Enemy';
import { textures } from '../gfx/textures';
import { explode } from '../systems/effects';
import { Weapon, type CombatContext } from './Weapon';

class Missile {
  readonly sprite = new Sprite(textures().missile);
  x = 0;
  y = 0;
  angle = 0;
  life = 0;
  target: Enemy | null = null;
  trail = 0;

  constructor(layer: Container) {
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = 'add';
    this.sprite.visible = false;
    layer.addChild(this.sprite);
  }
}

/** Missiles à tête chercheuse qui explosent en zone. */
export class Missiles extends Weapon {
  private readonly active: Missile[] = [];
  private readonly pool: Pool<Missile>;
  private readonly near: Enemy[] = [];
  private cooldown = 0.8;

  constructor() {
    super('missiles');
    this.pool = new Pool(() => new Missile(this.layer), CONFIG.pools.missiles);
  }

  override reset(): void {
    super.reset();
    for (const m of this.active) {
      m.sprite.visible = false;
      this.pool.release(m);
    }
    this.active.length = 0;
    this.cooldown = 0.8;
  }

  update(dt: number, ctx: CombatContext): void {
    const cfg = CONFIG.weapons.missiles;
    const { player, enemies } = ctx;

    this.cooldown -= dt;
    if (player.alive && this.cooldown <= 0 && enemies.count > 0) {
      this.cooldown = atLevel(cfg.cooldown, this.level) / ctx.stats.fireRateMult;
      ctx.fx.sfx('missile');
      const n = atLevel(cfg.count, this.level);
      for (let i = 0; i < n; i++) {
        // Lancés en éventail vers l'arrière, puis ils virent vers leur cible.
        const m = this.pool.acquire();
        m.x = player.x;
        m.y = player.y;
        m.angle = player.sprite.rotation + Math.PI + (i - (n - 1) / 2) * 0.7 + (Math.random() - 0.5) * 0.3;
        m.life = cfg.lifetime;
        m.target = null;
        m.sprite.visible = true;
        this.active.push(m);
      }
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const m = this.active[i];
      m.life -= dt;
      if (!m.target || !m.target.alive) m.target = enemies.nearest(m.x, m.y, 900);
      if (m.target) {
        // Tourne vers la cible, avec une vitesse de rotation limitée.
        const want = Math.atan2(m.target.y - m.y, m.target.x - m.x);
        let diff = want - m.angle;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const maxTurn = cfg.turnRate * dt;
        m.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
      }
      m.x += Math.cos(m.angle) * cfg.speed * dt;
      m.y += Math.sin(m.angle) * cfg.speed * dt;
      m.sprite.position.set(m.x, m.y);
      m.sprite.rotation = m.angle;

      m.trail -= dt;
      if (m.trail <= 0) {
        m.trail = 0.025;
        ctx.particles.emit({
          kind: 'dot',
          x: m.x - Math.cos(m.angle) * 8,
          y: m.y - Math.sin(m.angle) * 8,
          life: 0.3,
          size: 12,
          endSize: 3,
          color: CONFIG.colors.missile,
          alpha: 0.7,
        });
      }

      const hit = enemies.query(m.x, m.y, 6, this.near).length > 0;
      if (hit || m.life <= 0) {
        this.detonate(m, ctx);
        m.sprite.visible = false;
        this.pool.release(m);
        swapRemove(this.active, i);
      }
    }
  }

  private detonate(m: Missile, ctx: CombatContext): void {
    const cfg = CONFIG.weapons.missiles;
    const radius = atLevel(cfg.radius, this.level);
    const damage = atLevel(cfg.damage, this.level);
    explode(ctx.particles, m.x, m.y, CONFIG.colors.missile, radius / 90);
    ctx.fx.sfx('boom');
    ctx.fx.shake(CONFIG.juice.missileBlast.shake);
    for (const e of ctx.enemies.query(m.x, m.y, radius, this.near)) {
      ctx.damageEnemy(e, damage, 'missiles', Math.atan2(e.y - m.y, e.x - m.x), 220);
    }
  }
}
