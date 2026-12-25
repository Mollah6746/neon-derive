/**
 * Modes de jeu et liens de défi.
 * - Défi du jour : la graine vient de la date, donc mêmes vagues et mêmes choix pour tous.
 * - Partie libre : graine aléatoire, partageable pour que d'autres rejouent la même partie.
 */

export type RunMode = { kind: 'defi'; date: string } | { kind: 'libre'; seed: number };

/** Défi reçu par lien, avec éventuellement un score à battre. */
export interface IncomingChallenge {
  mode: RunMode;
  scoreToBeat: number | null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Date du jour au format AAAA-MM-JJ, selon l'heure locale du joueur. */
export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function randomFreeMode(): RunMode {
  return { kind: 'libre', seed: (Math.random() * 2 ** 32) >>> 0 };
}

/** Texte de graine qui alimente le générateur des vagues et des améliorations. */
export function seedOf(mode: RunMode): string {
  return mode.kind === 'defi' ? `defi:${mode.date}` : `libre:${mode.seed}`;
}

export function sameMode(a: RunMode, b: RunMode): boolean {
  return seedOf(a) === seedOf(b);
}

/** « 25 décembre 2026 » */
export function formatDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function modeLabel(mode: RunMode): string {
  if (mode.kind === 'libre') return 'Partie libre';
  return mode.date === todayKey() ? 'Défi du jour' : `Défi du ${formatDate(mode.date)}`;
}

/** Lien qui permet à quelqu'un d'autre de jouer la même partie. */
export function shareUrl(mode: RunMode, score: number): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  if (mode.kind === 'defi') url.searchParams.set('defi', mode.date);
  else url.searchParams.set('graine', String(mode.seed));
  url.searchParams.set('score', String(Math.floor(score)));
  return url.toString();
}

/** Lit un éventuel défi dans l'adresse de la page (?defi=… ou ?graine=…, &score=…). */
export function readIncoming(search = window.location.search): IncomingChallenge | null {
  const params = new URLSearchParams(search);
  const score = Number(params.get('score'));
  const scoreToBeat = Number.isFinite(score) && score > 0 ? Math.floor(score) : null;
  const date = params.get('defi');
  if (date && DATE_RE.test(date)) return { mode: { kind: 'defi', date }, scoreToBeat };
  const seed = Number(params.get('graine'));
  if (params.has('graine') && Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32) {
    return { mode: { kind: 'libre', seed }, scoreToBeat };
  }
  return null;
}
