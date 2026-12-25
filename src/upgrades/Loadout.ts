import { CONFIG } from '../config';
import type { Rng } from '../core/Rng';
import { PASSIVE_IDS, WEAPON_IDS, type OfferId, type UpgradeId } from './catalog';

/** Effets cumulés des bonus passifs. */
export interface Stats {
  damageMult: number;
  fireRateMult: number;
  speedMult: number;
  magnetRadius: number;
  regen: number;
  maxHpBonus: number;
}

/** Niveaux des améliorations possédées par le joueur et tirage des choix proposés. */
export class Loadout {
  private readonly levels = new Map<UpgradeId, number>();
  /** Ordre d'obtention (pour l'affichage et les statistiques). */
  readonly owned: UpgradeId[] = [];
  stats: Stats = Loadout.computeStats(new Map());

  reset(): void {
    this.levels.clear();
    this.owned.length = 0;
    this.add('blaster');
  }

  level(id: UpgradeId): number {
    return this.levels.get(id) ?? 0;
  }

  /** Monte d'un niveau l'amélioration `id`. */
  add(id: UpgradeId): void {
    const lvl = this.level(id) + 1;
    if (lvl === 1) this.owned.push(id);
    this.levels.set(id, lvl);
    this.stats = Loadout.computeStats(this.levels);
  }

  /**
   * Tire `count` choix distincts parmi les améliorations pas encore au maximum.
   * On mélange toujours la liste complète, puis on écarte ce qui est au maximum :
   * avec le même générateur, les choix proposés ne dépendent pas des choix précédents.
   */
  offers(rng: Rng, count: number = CONFIG.upgradeChoices): OfferId[] {
    const all: UpgradeId[] = rng.shuffle([...WEAPON_IDS, ...PASSIVE_IDS]);
    const picks: OfferId[] = all.filter((id) => this.level(id) < CONFIG.maxUpgradeLevel).slice(0, count);
    // Presque tout est au maximum : on complète avec soin et prime.
    for (const f of ['heal', 'bonus'] as const) if (picks.length < count) picks.push(f);
    return picks;
  }

  static computeStats(levels: ReadonlyMap<UpgradeId, number>): Stats {
    const p = CONFIG.passives;
    const l = (id: UpgradeId) => levels.get(id) ?? 0;
    return {
      damageMult: 1 + p.power.damagePerLevel * l('power'),
      fireRateMult: 1 + p.overclock.fireRatePerLevel * l('overclock'),
      speedMult: 1 + p.thrusters.speedPerLevel * l('thrusters'),
      magnetRadius: CONFIG.player.magnetRadius * (1 + p.magnet.radiusPerLevel * l('magnet')),
      regen: p.repair.regenPerLevel * l('repair'),
      maxHpBonus: p.armor.maxHpPerLevel * l('armor'),
    };
  }
}
