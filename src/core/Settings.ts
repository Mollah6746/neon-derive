import { CONFIG } from '../config';

/** Préférences du joueur, sauvegardées dans le navigateur. */
export interface Settings {
  muted: boolean;
  music: boolean;
  reduceFlashes: boolean;
  reduceShake: boolean;
  /** Mode Nouvel An : null = automatique (du 31 décembre au 1er janvier). */
  newYear: boolean | null;
}

const KEY = 'neon-derive:reglages';

function defaults(): Settings {
  // Si le système demande moins d'animations, on part sur les options réduites.
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return { muted: false, music: true, reduceFlashes: reduced, reduceShake: reduced, newYear: null };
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

/** Vrai si la date tombe dans la période festive définie dans la configuration. */
export function isNewYearDate(d = new Date()): boolean {
  const { autoFrom, autoTo } = CONFIG.newYear;
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  const from = autoFrom.month * 100 + autoFrom.day;
  const to = autoTo.month * 100 + autoTo.day;
  // La période peut passer d'une année à l'autre (31/12 → 01/01).
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

/** Valeur effective d'un réglage (le mode Nouvel An peut être automatique). */
export function settingOn(s: Settings, key: keyof Settings): boolean {
  if (key === 'newYear') return s.newYear ?? isNewYearDate();
  return s[key];
}
