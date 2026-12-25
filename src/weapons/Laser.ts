import { CONFIG, atLevel } from '../config';
import { hitSparks } from '../systems/effects';
import { Weapon, type CombatContext } from './Weapon';

/** Laser : un ou plusieurs rayons qui transpercent tout sur leur trajectoire. */
export class Laser extends Weapon {
  private cooldown = 0.5;

  constructor() {
    super('laser');
  }

  override reset(): void {
    super.reset();
    this.cooldown = 0.5;
  }

  update(dt: number, ctx: CombatContext): void {
    const cfg = CONFIG.weapons.laser;
    const { player, enemies } = ctx;
    this.cooldown -= dt;
    if (!player.alive || this.cooldown > 0) return;

    const target = enemies.nearest(player.x, player.y, cfg.length);
    if (!target) return;
    this.cooldown = atLevel(cfg.cooldown, this.level) / ctx.stats.fireRateMult;

    const width = atLevel(cfg.width, this.level);
    const damage = atLevel(cfg.damage, this.level);
    const beams = atLevel(cfg.beams, this.level);
    const base = Math.atan2(target.y - player.y, target.x - player.x);
    ctx.fx.sfx('laser');
    ctx.fx.shake(0.05);

    for (let k = 0; k < beams; k++) {
      const angle = base + (k * Math.PI * 2) / beams;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const x1 = player.x + dx * cfg.length;
      const y1 = player.y + dy * cfg.length;
      ctx.beams.line(player.x, player.y, x1, y1, CONFIG.colors.laser, width, cfg.duration);

      // Touche chaque ennemi dont la distance au segment est inférieure à son rayon.
      for (const e of enemies.active) {
        if (!e.alive) continue;
        const ex = e.x - player.x;
        const ey = e.y - player.y;
        const along = ex * dx + ey * dy;
        if (along < 0 || along > cfg.length) continue;
        const perp = Math.abs(ex * dy - ey * dx);
        if (perp > e.radius + width / 2) continue;
        hitSparks(ctx.particles, e.x, e.y, angle, CONFIG.colors.laser);
        ctx.damageEnemy(e, damage, 'laser', angle, cfg.knockback);
      }
    }
    ctx.particles.emit({ kind: 'dot', x: player.x, y: player.y, life: 0.15, size: 50, endSize: 10, color: CONFIG.colors.laser });
  }
}
