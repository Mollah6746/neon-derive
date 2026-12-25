/** Préférences du joueur, sauvegardées dans le navigateur. */
export interface Settings {
  muted: boolean;
  music: boolean;
  reduceFlashes: boolean;
  reduceShake: boolean;
}

const KEY = 'neon-derive:reglages';

function defaults(): Settings {
  // Si le système demande moins d'animations, on part sur les options réduites.
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return { muted: false, music: true, reduceFlashes: reduced, reduceShake: reduced };
}

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return { ...defaults(), ...saved };
  } catch {
    return defaults();
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Stockage indisponible (navigation privée) : tant pis, on garde en mémoire.
  }
}
