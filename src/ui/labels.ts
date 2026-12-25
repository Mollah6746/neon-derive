import type { EnemyKind } from '../config';
import type { DeathCause } from '../core/World';

export const ENEMY_NAMES: Record<EnemyKind, string> = {
  chaser: 'Chasseur',
  swarmer: 'Essaim',
  tank: 'Cuirassé',
  shooter: 'Tireur',
};

export function deathCauseLabel(cause: DeathCause | null): string {
  if (cause === null) return '—';
  if (cause === 'shot') return 'Tir ennemi';
  return ENEMY_NAMES[cause];
}
