import type { SfxName } from '../audio/sfx';

/**
 * Retours au joueur déclenchés par la simulation : sons et sensations.
 * Le monde et les armes n'ont pas besoin de savoir comment c'est rendu.
 */
export interface Feedback {
  sfx(name: SfxName): void;
  /** Ajoute du « traumatisme » (0 à 1) : l'écran tremble. */
  shake(amount: number): void;
  /** Micro-pause : le jeu se fige pendant `seconds` (temps réel). */
  freeze(seconds: number): void;
  /** Ralenti : le temps passe à `scale` pendant `seconds` (temps réel). */
  slowmo(scale: number, seconds: number): void;
  /** Flash plein écran. */
  flash(color: number, alpha: number): void;
}
