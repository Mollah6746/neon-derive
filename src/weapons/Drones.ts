import { Sprite } from 'pixi.js';
import { CONFIG, atLevel } from '../config';
import type { Enemy } from '../entities/Enemy';
import { textures } from '../gfx/textures';
import { hitSparks } from '../systems/effects';
import { Weapon, type CombatContext } from './Weapon';

const MAX_DRONES = Math.max(...CONFIG.weapons.drones.count);

/** Drones en orbite autour du vaisseau, qui percutent les ennemis. */
export class Drones extends Weapon {
  private readonly sprites: Sprite[] = [];
  /** Moment du dernier coup reçu par chaque ennemi (évite de frapper à chaque image). */
  private readonly lastHit = new Map<Enemy, number>();
  private readonly near: Enemy[] = [];
  private angle = 0;
  private clock = 0;
  private cleanup = 0;

  constructor() {
    super('drones');
    for (let i = 0; i < MAX_DRONES; i++) {
      const s = new Sprite(textures().drone);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.visible = false;
      this.sprites.push(s);
      this.layer.addChild(s);
    }
  }

  override reset(): void {
    super.reset();
    for (const s of this.sprites) s.visible = false;
    this.lastHit.clear();
  }

  update(dt: number, ctx: CombatContext): void {
    const cfg = CONFIG.weapons.drones;
    const { player } = ctx;
    const n = atLevel(cfg.count, this.level);
    const orbit = atLevel(cfg.orbitRadius, this.level);
    const damage = atLevel(cfg.damage, this.level);
    const interval = cfg.hitInterval / ctx.stats.fireRateMult;

    this.clock += dt;
    this.angle += atLevel(cfg.orbitSpeed, this.level) * dt;
    this.cleanup -= dt;
    if (this.cleanup <= 0) {
      this.cleanup = 5;
      this.lastHit.clear();
    }

    for (let i = 0; i < this.sprites.length; i++) {
      const s = this.sprites[i];
      s.visible = i < n && player.alive;
      if (!s.visible) continue;
      const a = this.angle + (i / n) * Math.PI * 2;
      const x = player.x + Math.cos(a) * orbit;
      const y = player.y + Math.sin(a) * orbit;
      s.position.set(x, y);
      s.rotation = -this.clock * 4;

      for (const e of ctx.enemies.query(x, y, cfg.radius, this.near)) {
        const last = this.lastHit.get(e) ?? -Infinity;
        if (this.clock - last < interval) continue;
        this.lastHit.set(e, this.clock);
        const away = Math.atan2(e.y - player.y, e.x - player.x);
        hitSparks(ctx.particles, x, y, away, CONFIG.colors.drone);
        ctx.damageEnemy(e, damage, 'drones', away, cfg.knockback);
      }
    }
  }
}
