import { CONFIG, atLevel } from '../config';
import type { Enemy } from '../entities/Enemy';
import { Weapon, type CombatContext } from './Weapon';

/** Éclair en chaîne : frappe l'ennemi le plus proche puis rebondit sur ses voisins. */
export class Lightning extends Weapon {
  private readonly struck = new Set<Enemy>();
  private cooldown = 0.6;

  constructor() {
    super('lightning');
  }

  override reset(): void {
    super.reset();
    this.cooldown = 0.6;
  }

  update(dt: number, ctx: CombatContext): void {
    const cfg = CONFIG.weapons.lightning;
    const { player, enemies, particles } = ctx;
    this.cooldown -= dt;
    if (!player.alive || this.cooldown > 0) return;

    let current = enemies.nearest(player.x, player.y, cfg.range);
    if (!current) return;
    this.cooldown = atLevel(cfg.cooldown, this.level) / ctx.stats.fireRateMult;

    const damage = atLevel(cfg.damage, this.level);
    const jumps = atLevel(cfg.chains, this.level);
    const points = [{ x: player.x, y: player.y }];
    this.struck.clear();

    for (let i = 0; i <= jumps && current; i++) {
      // On mémorise la position avant les dégâts : l'ennemi peut être détruit.
      const { x, y } = current;
      this.struck.add(current);
      points.push({ x, y });
      particles.emit({ kind: 'dot', x, y, life: 0.2, size: 46, endSize: 8, color: CONFIG.colors.lightning });
      const prev = points[points.length - 2];
      ctx.damageEnemy(current, damage, 'lightning', Math.atan2(y - prev.y, x - prev.x), 60);
      current = enemies.nearest(x, y, cfg.chainRange, this.struck);
    }
    ctx.beams.lightning(points, CONFIG.colors.lightning, 3, 0.22);
    ctx.fx.sfx('zap');
  }
}
