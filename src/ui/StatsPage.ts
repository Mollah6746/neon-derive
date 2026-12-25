import type { RunRecord } from '../data/Records';
import { CATALOG, WEAPON_IDS } from '../upgrades/catalog';
import { barList, columnChart, fmtNumber, lineChart, timeTicks, type BarRow } from './charts';
import { cssColor, icon } from './dom';
import { formatTime } from './Hud';
import { ENEMY_NAMES } from './labels';

const SCORE_RUNS = 50;
const TIME_RUNS = 30;
const TABLE_RUNS = 15;

const date = (iso: string): string =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const modeName = (r: RunRecord): string => (r.mode === 'defi' ? `Défi ${r.challenge.split('-').reverse().join('/')}` : 'Libre');
/** Durée longue : « 4 h 25 min », ou « 12:30 » sous une heure. */
const duration = (seconds: number): string => {
  if (seconds < 3600) return formatTime(seconds);
  const h = Math.floor(seconds / 3600);
  return `${h} h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')} min`;
};
const pct = (part: number, total: number): string => `${Math.round((100 * part) / Math.max(1, total))} %`;

/** Cause de défaite regroupée par type (tous les boss ensemble). */
function causeName(r: RunRecord): string {
  if (r.cause === null) return 'Inconnue';
  if (r.cause === 'shot') return 'Tir ennemi';
  return ENEMY_NAMES[r.cause];
}

function tile(label: string, value: string): string {
  return `<div class="tile"><span class="tile-label">${label}</span><span class="tile-value">${value}</span></div>`;
}

function card(title: string, subtitle: string, body: string, wide = false): string {
  return `<section class="chart-card ${wide ? 'wide' : ''}"><h3>${title}</h3><p class="chart-sub">${subtitle}</p>${body}</section>`;
}

/** HTML de la page de statistiques. */
export function renderStats(records: readonly RunRecord[]): string {
  const n = records.length;
  if (n === 0) {
    return `<p class="empty">Aucune partie enregistrée pour l'instant.<br>Terminez une partie pour voir vos statistiques ici.</p>`;
  }

  const best = Math.max(...records.map((r) => r.score));
  const longest = Math.max(...records.map((r) => r.time));
  const totalTime = records.reduce((s, r) => s + r.time, 0);
  const tiles = [
    tile('Parties jouées', fmtNumber(n)),
    tile('Meilleur score', fmtNumber(best)),
    tile('Plus longue survie', formatTime(longest)),
    tile('Temps de jeu total', duration(totalTime)),
    tile('Ennemis détruits', fmtNumber(records.reduce((s, r) => s + r.kills, 0))),
    tile('Boss vaincus', fmtNumber(records.reduce((s, r) => s + r.bosses, 0))),
  ].join('');

  // Évolution des scores
  const recent = records.slice(-SCORE_RUNS);
  const first = n - recent.length + 1;
  const scores = recent.map((r, i) => ({
    value: r.score,
    tip: `Partie ${first + i} · ${date(r.playedAt)} · ${modeName(r)} : ${fmtNumber(r.score)} points`,
  }));
  const scoreChart =
    recent.length < 2
      ? `<p class="chart-note">Jouez au moins deux parties pour voir la courbe.</p>`
      : lineChart(scores, {
          ref: { value: best, label: `Record ${fmtNumber(best)}` },
          xLabels: [`Partie ${first}`, `Partie ${n}`],
          ariaLabel: `Score des ${recent.length} dernières parties`,
        });

  // Temps de survie
  const recentT = records.slice(-TIME_RUNS);
  const firstT = n - recentT.length + 1;
  const avg = totalTime / n;
  const timeChart = columnChart(
    recentT.map((r, i) => ({ value: r.time, tip: `Partie ${firstT + i} · ${date(r.playedAt)} : ${formatTime(r.time)}` })),
    {
      ref: { value: avg, label: `Moyenne ${formatTime(avg)}` },
      xLabels: [`Partie ${firstT}`, `Partie ${n}`],
      formatY: (v) => formatTime(v),
      ticks: timeTicks,
      ariaLabel: `Temps de survie des ${recentT.length} dernières parties`,
    },
  );

  // Armes utilisées : part des parties où l'arme a été prise, et part des dégâts.
  const totalDamage = records.reduce((s, r) => s + WEAPON_IDS.reduce((t, id) => t + (r.damage[id] ?? 0), 0), 0);
  const weaponRows: BarRow[] = WEAPON_IDS.map((id) => {
    const used = records.filter((r) => (r.weapons[id] ?? 0) > 0).length;
    const dmg = records.reduce((s, r) => s + (r.damage[id] ?? 0), 0);
    const info = CATALOG[id];
    return {
      label: info.name,
      mark: `<span class="mark" style="color:${cssColor(info.color)}">${icon(info.icon)}</span>`,
      value: used / n,
      display: pct(used, n),
      tip: `${info.name} : prise dans ${used} partie${used > 1 ? 's' : ''} sur ${n} · ${pct(dmg, totalDamage)} des dégâts infligés`,
    };
  }).sort((a, b) => b.value - a.value);

  // Causes de défaite
  const causes = new Map<string, number>();
  for (const r of records) causes.set(causeName(r), (causes.get(causeName(r)) ?? 0) + 1);
  const causeRows: BarRow[] = [...causes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      value: count,
      display: fmtNumber(count),
      tip: `${label} : ${count} défaite${count > 1 ? 's' : ''} (${pct(count, n)})`,
    }));

  // Tableau des dernières parties (sert aussi de vue détaillée des graphiques).
  const rows = records
    .slice(-TABLE_RUNS)
    .reverse()
    .map(
      (r) => `<tr><td>${date(r.playedAt)}</td><td>${modeName(r)}</td><td class="num">${fmtNumber(r.score)}</td>
        <td class="num">${formatTime(r.time)}</td><td class="num">${r.level}</td><td class="num">${r.bosses}</td>
        <td>${r.cause === 'boss' && r.killerBoss ? r.killerBoss : causeName(r)}</td></tr>`,
    )
    .join('');
  const table = `<div class="table-wrap"><table class="runs">
    <thead><tr><th>Date</th><th>Mode</th><th class="num">Score</th><th class="num">Survie</th><th class="num">Niveau</th><th class="num">Boss</th><th>Détruit par</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;

  return `
    <div class="tiles">${tiles}</div>
    <div class="chart-grid">
      ${card('Évolution des scores', `${recent.length} dernière${recent.length > 1 ? 's' : ''} partie${recent.length > 1 ? 's' : ''}`, scoreChart)}
      ${card('Temps de survie', `${recentT.length} dernière${recentT.length > 1 ? 's' : ''} partie${recentT.length > 1 ? 's' : ''}`, timeChart)}
      ${card('Armes utilisées', 'Part des parties où l\'arme a été obtenue', barList(weaponRows, 1))}
      ${card('Causes de défaite', `Sur ${n} partie${n > 1 ? 's' : ''}`, barList(causeRows))}
      ${card('Dernières parties', `Les ${Math.min(TABLE_RUNS, n)} plus récentes · toutes les parties sont dans l'export CSV`, table, true)}
    </div>`;
}
