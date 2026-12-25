/** Petits utilitaires pour l'interface HTML. */

export function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** Icône SVG (viewBox 24×24) tracée avec la couleur du texte. */
export function icon(paths: string): string {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}
