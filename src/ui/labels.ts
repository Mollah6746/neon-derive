import type { EnemyKind } from '../config';
import type { DeathCause } from '../core/World';

export const ENEMY_NAMES: Record<EnemyKind, string> = {
  chaser: 'Chasseur',
  swarmer: 'Essaim',
  tank: 'Cuirassé',
  shooter: 'Tireur',
  boss: 'Boss',
};

export function deathCauseLabel(cause: DeathCause | null, bossName: string | null = null): string {
  if (cause === null) return '—';
  if (cause === 'shot') return 'Tir ennemi';
  if (cause === 'boss' && bossName) return `${bossName} (boss)`;
  return ENEMY_NAMES[cause];
}
