import { Sprite } from 'pixi.js';
import { CONFIG, atLevel } from '../config';
import type { Enemy } from '../entities/Enemy';
import { textures } from '../gfx/textures';
import { explode } from '../systems/effects';
import { Weapon, type CombatContext } from './Weapon';

/** Bouclier : absorbe des coups puis libère une onde de choc. Se recharge avec le temps. */
export class Shield extends Weapon {
  charges = 0;
  private readonly sprite = new Sprite(textures().ring);
  private readonly near: Enemy[] = [];
  private recharge = 0;
  private clock = 0;
  private pulse = 0;

  constructor() {
    super('shield');
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = 'add';
    this.sprite.tint = CONFIG.colors.shield;
    this.sprite.visible = false;
    this.layer.addChild(this.sprite);
  }

  override reset(): void {
    super.reset();
    this.charges = 0;
    this.recharge = 0;
    this.sprite.visible = false;
  }

  /** Appelé quand le niveau augmente : recharge immédiatement une charge. */
  onLevelUp(): void {
    this.charges = Math.min(this.charges + 1, atLevel(CONFIG.weapons.shield.charges, this.level));
  }

  update(dt: number, ctx: CombatContext): void {
    const cfg = CONFIG.weapons.shield;
    const max = atLevel(cfg.charges, this.level);
    this.clock += dt;
    this.pulse = Math.max(0, this.pulse - dt * 3);

    if (this.charges < max) {
      this.recharge += dt * ctx.stats.fireRateMult;
      if (this.recharge >= atLevel(cfg.recharge, this.level)) {
        this.recharge = 0;
        this.charges++;
        this.pulse = 1;
      }
    }

    const { player } = ctx;
    const s = this.sprite;
    s.visible = player.alive && this.charges > 0;
    if (s.visible) {
      const size = (player.radius + 14) * 2 * (1 + this.pulse * 0.4);
      s.position.set(player.x, player.y);
      s.scale.set(size / (s.texture.width * 0.78));
      s.alpha = 0.35 + 0.2 * this.charges + Math.sin(this.clock * 5) * 0.08 + this.pulse * 0.5;
    }
  }

  /** Tente d'absorber un coup. Renvoie true si le bouclier l'a encaissé. */
  absorb(ctx: CombatContext): boolean {
    if (this.level === 0 || this.charges <= 0) return false;
    this.charges--;
    this.recharge = 0;
    const cfg = CONFIG.weapons.shield;
    const { player } = ctx;
    const radius = atLevel(cfg.burstRadius, this.level);
    const damage = atLevel(cfg.burstDamage, this.level);
    explode(ctx.particles, player.x, player.y, CONFIG.colors.shield, radius / 70);
    for (const e of ctx.enemies.query(player.x, player.y, radius, this.near)) {
      ctx.damageEnemy(e, damage, 'shield', Math.atan2(e.y - player.y, e.x - player.x), cfg.burstKnockback);
    }
    return true;
  }
}
