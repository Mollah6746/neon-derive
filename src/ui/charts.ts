/**
 * Petits graphiques sans bibliothèque (SVG et HTML), une seule série chacun.
 * Les couleurs viennent de variables CSS (--series, textes, grille) définies dans style.css.
 * Chaque marque porte un attribut data-tip, affiché en info-bulle par `bindTooltip`.
 */

const W = 560;
const PAD = { left: 52, right: 18, top: 18, bottom: 30 };

export interface Point {
  value: number;
  /** Texte de l'info-bulle. */
  tip: string;
}

export interface RefLine {
  value: number;
  label: string;
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Nombre au format français : complet sous 10 000, compact au-delà (12 k). */
export function fmtNumber(n: number, compact = false): string {
  if (compact && Math.abs(n) >= 10000) {
    return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  }
  return Math.round(n).toLocaleString('fr-FR');
}

/** Graduations « rondes » (1, 2, 5 × 10ⁿ) de 0 jusqu'au-dessus de `max`. */
function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.999; v += step) ticks.push(v);
  return ticks;
}

/** Graduations pour des durées en secondes : pas de 5 s, 10 s, 15 s, 30 s, 1 min, 2 min… */
export function timeTicks(max: number): number[] {
  const steps = [5, 10, 15, 30, 60, 120, 180, 300, 600, 900, 1800];
  const step = steps.find((s) => max / s <= 5) ?? 3600;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.999; v += step) ticks.push(v);
  return ticks;
}

interface Frame {
  h: number;
  y: (v: number) => number;
  innerW: number;
  grid: string;
}

/** Axe vertical, grille horizontale et repères de l'axe horizontal. */
function frame(
  max: number,
  height: number,
  formatY: (v: number) => string,
  xLabels: [string, string],
  tickFn: (max: number) => number[] = niceTicks,
): Frame {
  const ticks = tickFn(max);
  const top = ticks[ticks.length - 1];
  const innerH = height - PAD.top - PAD.bottom;
  const innerW = W - PAD.left - PAD.right;
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const lines = ticks
    .map(
      (t) => `<line class="grid" x1="${PAD.left}" x2="${W - PAD.right}" y1="${y(t)}" y2="${y(t)}"/>
        <text class="axis" x="${PAD.left - 8}" y="${y(t) + 4}" text-anchor="end">${formatY(t)}</text>`,
    )
    .join('');
  const xAxis = `<text class="axis" x="${PAD.left}" y="${height - 8}">${esc(xLabels[0])}</text>
    <text class="axis" x="${W - PAD.right}" y="${height - 8}" text-anchor="end">${esc(xLabels[1])}</text>`;
  return { h: height, y, innerW, grid: lines + xAxis };
}

/** Ligne de référence en pointillés, avec son nom et sa valeur au bout. */
function refLine(f: Frame, ref: RefLine | undefined): string {
  if (!ref) return '';
  const y = f.y(ref.value);
  return `<line class="ref" x1="${PAD.left}" x2="${W - PAD.right}" y1="${y}" y2="${y}"/>
    <text class="ref-label" x="${W - PAD.right}" y="${y - 6}" text-anchor="end">${esc(ref.label)}</text>`;
}

/** Courbe (évolution dans le temps). */
export function lineChart(points: Point[], opts: { height?: number; ref?: RefLine; xLabels: [string, string]; formatY?: (v: number) => string; ariaLabel: string }): string {
  const height = opts.height ?? 220;
  const formatY = opts.formatY ?? ((v) => fmtNumber(v, true));
  const max = Math.max(...points.map((p) => p.value), opts.ref?.value ?? 0);
  const f = frame(max, height, formatY, opts.xLabels);
  const n = points.length;
  const x = (i: number) => PAD.left + (n === 1 ? f.innerW / 2 : (i / (n - 1)) * f.innerW);
  const coords = points.map((p, i) => [x(i), f.y(p.value)] as const);
  const path = coords.map(([cx, cy], i) => `${i ? 'L' : 'M'}${cx.toFixed(1)},${cy.toFixed(1)}`).join('');
  const base = f.y(0);
  const area = n > 1 ? `<path class="area" d="${path}L${coords[n - 1][0]},${base}L${coords[0][0]},${base}Z"/>` : '';
  const hits = coords
    .map(([cx, cy], i) => `<g class="pt" data-tip="${esc(points[i].tip)}"><circle class="hit" cx="${cx}" cy="${cy}" r="12"/><circle class="dot" cx="${cx}" cy="${cy}" r="4"/></g>`)
    .join('');
  const [lx, ly] = coords[n - 1];
  // L'étiquette de fin passe sous le point si elle heurterait celle de la ligne de référence.
  const nearRef = opts.ref !== undefined && Math.abs(f.y(opts.ref.value) - ly) < 22;
  const labelY = nearRef ? ly + 20 : ly - 10;
  const last = `<circle class="dot end" cx="${lx}" cy="${ly}" r="4"/>
    <text class="value-label" x="${lx - 8}" y="${labelY}" text-anchor="end">${fmtNumber(points[n - 1].value)}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(opts.ariaLabel)}">
    ${f.grid}${area}${refLine(f, opts.ref)}<path class="line" d="${path}"/>${last}${hits}</svg>`;
}

/** Colonnes (une par partie). */
export function columnChart(
  points: Point[],
  opts: { height?: number; ref?: RefLine; xLabels: [string, string]; formatY: (v: number) => string; ticks?: (max: number) => number[]; ariaLabel: string },
): string {
  const height = opts.height ?? 220;
  const max = Math.max(...points.map((p) => p.value), opts.ref?.value ?? 0);
  const f = frame(max, height, opts.formatY, opts.xLabels, opts.ticks);
  const n = points.length;
  const slot = f.innerW / n;
  const bw = Math.max(2, Math.min(24, slot - 2)); // ≤ 24 px, 2 px d'écart entre colonnes
  const base = f.y(0);
  const bars = points
    .map((p, i) => {
      const cx = PAD.left + slot * i + slot / 2;
      const top = f.y(p.value);
      const h = base - top;
      const r = Math.min(4, bw / 2, h);
      const x0 = cx - bw / 2;
      // Coins arrondis en haut seulement, carrés sur la ligne de base.
      const d = h <= 0 ? '' : `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${base}Z`;
      return `<g class="bar" data-tip="${esc(p.tip)}"><rect class="hit" x="${PAD.left + slot * i}" y="${PAD.top}" width="${slot}" height="${base - PAD.top}"/><path class="col" d="${d}"/></g>`;
    })
    .join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(opts.ariaLabel)}">
    ${f.grid}${bars}${refLine(f, opts.ref)}</svg>`;
}

export interface BarRow {
  label: string;
  /** Petite marque d'identité à gauche du libellé (icône HTML). */
  mark?: string;
  value: number;
  display: string;
  tip: string;
}

/** Barres horizontales classées, valeur au bout de la barre. */
export function barList(rows: BarRow[], max = Math.max(...rows.map((r) => r.value), 1)): string {
  return `<div class="bar-list">${rows
    .map(
      (r) => `<div class="bar-row" data-tip="${esc(r.tip)}">
        <span class="bar-label">${r.mark ?? ''}${esc(r.label)}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${(100 * r.value) / max}%"></span><span class="bar-value">${esc(r.display)}</span></span>
      </div>`,
    )
    .join('')}</div>`;
}

/** Affiche le texte `data-tip` de l'élément survolé dans `tip`. */
export function bindTooltip(root: HTMLElement, tip: HTMLElement): void {
  const show = (e: MouseEvent) => {
    const target = (e.target as Element).closest<HTMLElement | SVGElement>('[data-tip]');
    if (!target || !root.contains(target)) {
      tip.classList.add('hidden');
      return;
    }
    tip.textContent = target.getAttribute('data-tip');
    tip.classList.remove('hidden');
    const box = root.getBoundingClientRect();
    const x = e.clientX - box.left + root.scrollLeft;
    const y = e.clientY - box.top + root.scrollTop;
    const left = Math.min(x + 14, root.clientWidth - tip.offsetWidth - 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${y - tip.offsetHeight - 12}px`;
  };
  root.addEventListener('mousemove', show);
  root.addEventListener('mouseleave', () => tip.classList.add('hidden'));
}
