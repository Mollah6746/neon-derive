import { Container } from 'pixi.js';
import type { Feedback } from '../core/Feedback';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { Beams } from '../systems/Beams';
import type { Enemies } from '../systems/Enemies';
import type { Particles } from '../systems/Particles';
import type { WeaponId } from '../upgrades/catalog';
import type { Stats } from '../upgrades/Loadout';

/** Ce dont une arme a besoin pour agir sur le monde. */
export interface CombatContext {
  readonly player: Player;
  readonly enemies: Enemies;
  readonly particles: Particles;
  readonly beams: Beams;
  readonly stats: Stats;
  /** Sons et sensations. */
  readonly fx: Feedback;
  /**
   * Inflige des dégâts (le bonus de Puissance est appliqué ici).
   * `angle` et `knockback` : direction et force du recul.
   */
  damageEnemy(e: Enemy, amount: number, source: WeaponId, angle?: number, knockback?: number): void;
}

/** Base commune des armes. Niveau 0 = arme non possédée (inactive). */
export abstract class Weapon {
  level = 0;
  readonly layer = new Container();

  constructor(readonly id: WeaponId) {}

  /** Appelé à chaque image si l'arme est possédée. */
  abstract update(dt: number, ctx: CombatContext): void;

  /** Remise à zéro en début de partie. */
  reset(): void {
    this.level = 0;
  }
}
