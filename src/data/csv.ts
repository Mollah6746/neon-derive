import { CATALOG, WEAPON_IDS } from '../upgrades/catalog';
import { formatTime } from '../ui/Hud';
import { deathCauseLabel } from '../ui/labels';
import type { RunRecord } from './Records';

/** Échappe une cellule CSV (séparateur « ; », le format attendu par Excel en français). */
function cell(value: string | number): string {
  const s = String(value);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Une ligne par partie, avec une colonne de niveau et une de dégâts pour chaque arme. */
export function recordsToCsv(records: readonly RunRecord[]): string {
  const header = [
    'Date',
    'Mode',
    'Défi ou graine',
    'Score',
    'Survie (s)',
    'Survie',
    'Niveau',
    'Ennemis détruits',
    'Boss vaincus',
    'Cause de la défaite',
    ...WEAPON_IDS.map((id) => `${CATALOG[id].name} (niveau)`),
    ...WEAPON_IDS.map((id) => `${CATALOG[id].name} (dégâts)`),
  ];
  const rows = records.map((r) => [
    new Date(r.playedAt).toLocaleString('fr-FR'),
    r.mode === 'defi' ? 'Défi' : 'Libre',
    r.challenge,
    r.score,
    Math.floor(r.time),
    formatTime(r.time),
    r.level,
    r.kills,
    r.bosses,
    deathCauseLabel(r.cause, r.killerBoss),
    ...WEAPON_IDS.map((id) => r.weapons[id] ?? 0),
    ...WEAPON_IDS.map((id) => Math.round(r.damage[id] ?? 0)),
  ]);
  // BOM UTF-8 : Excel affiche alors correctement les accents.
  return '\uFEFF' + [header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n');
}

/** Propose le téléchargement d'un fichier texte. */
export function download(filename: string, content: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
