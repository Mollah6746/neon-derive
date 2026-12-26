import { CONFIG } from '../config';
import { settingOn, type Settings } from '../core/Settings';
import { CATALOG, describe, type OfferId } from '../upgrades/catalog';
import { cssColor, icon } from './dom';
import { bindTooltip } from './charts';
import { formatTime } from './Hud';
import { renderStats } from './StatsPage';
import type { RunRecord } from '../data/Records';

export interface RunResult {
  modeLabel: string;
  score: number;
  time: number;
  kills: number;
  level: number;
  bosses: number;
  cause: string;
  isBest: boolean;
  /** Meilleur score avant cette partie (toutes parties). */
  previousBest: number;
  /** Meilleur score précédent sur le même défi (0 si première tentative), null en partie libre. */
  previousBestSameSeed: number | null;
  /** Score à battre reçu par lien, le cas échéant. */
  scoreToBeat: number | null;
}

export interface GameOverActions {
  onReplay(): void;
  /** Copie le défi ; renvoie le texte copié et si la copie a réussi. */
  onCopy(): Promise<{ ok: boolean; text: string }>;
  onStats(): void;
  onMenu(): void;
}

export interface TitleInfo {
  best: number;
  dailyLabel: string;
  dailyBest: number;
  /** Défi reçu par lien. */
  incoming: { label: string; scoreToBeat: number | null } | null;
}

export interface TitleActions {
  onFree(): void;
  onDaily(): void;
  onStats(): void;
  onIncoming(): void;
}

export interface StatsActions {
  onBack(): void;
  onExport(): void;
  onClear(): void;
}

/** « Bonne année 2027 ! » : l'année qui commence (la suivante si l'on est en décembre). */
export function newYearGreeting(d = new Date()): string {
  return `Bonne année ${d.getFullYear() + (d.getMonth() === 11 ? 1 : 0)} !`;
}

const fmt = (n: number): string => Math.floor(n).toLocaleString('fr-FR');

const SETTING_LABELS: [keyof Settings, string, boolean][] = [
  // [réglage, libellé, coché quand le réglage vaut false ?]
  ['muted', 'Son', true],
  ['music', 'Musique', false],
  ['reduceFlashes', 'Réduire les flashs', false],
  ['reduceShake', 'Réduire les tremblements', false],
  ['newYear', 'Mode Nouvel An', false],
];

export interface Offer {
  id: OfferId;
  /** Niveau qu'atteindra l'amélioration si elle est choisie (1 = nouvelle). */
  nextLevel: number;
}

/** Écrans superposés au jeu : titre, pause, choix d'amélioration, fin de partie, statistiques. */
export class Screens {
  private readonly root: HTMLDivElement;
  /** Action du choix n°1, 2, 3 au clavier pendant l'écran de niveau. */
  private choices: (() => void)[] = [];

  constructor(
    parent: HTMLElement,
    private readonly settings: Settings,
    private readonly onSettingChange: (key: keyof Settings, value: boolean) => void,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'screen hidden';
    parent.appendChild(this.root);
  }

  hide(): void {
    this.root.classList.add('hidden');
    this.root.classList.remove('levelup');
    this.root.innerHTML = '';
    this.choices = [];
  }

  private show(html: string, extraClass = ''): void {
    this.root.className = `screen ${extraClass}`;
    this.root.innerHTML = html;
    this.bindSettings();
  }

  /** Interrupteurs de réglages (son, musique, accessibilité). */
  private settingsHtml(): string {
    const items = SETTING_LABELS.map(([key, label, inverted]) => {
      const on = settingOn(this.settings, key) !== inverted;
      return `<label class="toggle"><input type="checkbox" data-setting="${key}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
    }).join('');
    return `<div class="settings">${items}</div>`;
  }

  private bindSettings(): void {
    this.root.querySelectorAll<HTMLInputElement>('[data-setting]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.setting as keyof Settings;
        const inverted = SETTING_LABELS.find(([k]) => k === key)![2];
        this.onSettingChange(key, inverted ? !input.checked : input.checked);
      });
    });
  }

  /** Met à jour les cases si un réglage change ailleurs (touche M, bouton muet). */
  refreshSettings(): void {
    for (const [key, , inverted] of SETTING_LABELS) {
      const input = this.root.querySelector<HTMLInputElement>(`[data-setting="${key}"]`);
      if (input) input.checked = settingOn(this.settings, key) !== inverted;
    }
    this.root.querySelector('.festive')?.classList.toggle('hidden', !settingOn(this.settings, 'newYear'));
  }

  title(info: TitleInfo, actions: TitleActions): void {
    const incoming = info.incoming
      ? `<div class="incoming">
          <div class="incoming-text">Un ami vous défie · ${info.incoming.label}${
            info.incoming.scoreToBeat ? `<br><strong>${fmt(info.incoming.scoreToBeat)} points</strong> à battre` : ''
          }</div>
          <button class="btn" data-action="incoming">Relever le défi</button>
        </div>`
      : '';
    this.show(`
      <h1 class="title">NÉON <span>DÉRIVE</span></h1>
      <p class="subtitle">Survivez à la nuée.</p>
      <p class="festive ${settingOn(this.settings, 'newYear') ? '' : 'hidden'}">${newYearGreeting()} Les ennemis éclatent en feux d'artifice.</p>
      ${incoming}
      <div class="menu">
        <button class="btn ${info.incoming ? 'secondary' : ''}" data-action="daily">
          Défi du jour<small>${info.dailyLabel} · ${info.dailyBest > 0 ? `votre record : ${fmt(info.dailyBest)}` : 'mêmes vagues pour tous'}</small>
        </button>
        <button class="btn secondary" data-action="free">Partie libre</button>
        <button class="btn secondary" data-action="stats">Statistiques</button>
      </div>
      ${info.best > 0 ? `<p class="hint">Meilleur score : <strong class="best">${fmt(info.best)}</strong></p>` : ''}
      <div class="help">
        <div class="only-desktop"><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : se déplacer</div>
        <div class="only-touch help-main">Glissez le doigt pour vous déplacer</div>
        <div>Le tir est automatique. Ramassez l'XP pour choisir des améliorations.</div>
        <div class="only-desktop"><kbd>Échap</kbd> : pause · <kbd>M</kbd> : couper le son</div>
        <div class="only-touch">Bouton pause en haut à droite</div>
      </div>
      ${this.settingsHtml()}`);
    if (info.incoming) this.bind('incoming', actions.onIncoming, true);
    this.bind('daily', actions.onDaily, !info.incoming);
    this.bind('free', actions.onFree);
    this.bind('stats', actions.onStats);
  }

  pause(onResume: () => void, onQuit: () => void): void {
    this.show(`
      <h2 class="heading">Pause</h2>
      <div class="menu">
        <button class="btn" data-action="resume">Reprendre</button>
        <button class="btn secondary" data-action="quit">Abandonner la partie</button>
      </div>
      <p class="hint only-desktop">Échap pour reprendre · une partie abandonnée n'est pas enregistrée</p>
      <p class="hint only-touch">Une partie abandonnée n'est pas enregistrée</p>
      ${this.settingsHtml()}`);
    this.bind('resume', onResume, true);
    this.bind('quit', onQuit);
  }

  levelUp(level: number, offers: Offer[], onPick: (id: OfferId) => void): void {
    const cards = offers
      .map(({ id, nextLevel }, i) => {
        const info = CATALOG[id];
        const isNew = nextLevel === 1 && (info.kind === 'Arme' || info.kind === 'Bonus') && id !== 'bonus';
        const tag = id === 'heal' || id === 'bonus' ? info.kind : isNew ? 'Nouveau' : `Niv. ${nextLevel}`;
        const lines = describe(id, nextLevel)
          .map((l) => `<li>${l}</li>`)
          .join('');
        return `
          <button class="card" data-choice="${i}" style="--c:${cssColor(info.color)}">
            <span class="card-key">${i + 1}</span>
            <span class="card-icon">${icon(info.icon)}</span>
            <span class="card-kind">${info.kind}</span>
            <span class="card-name">${info.name}</span>
            <span class="card-tag ${isNew ? 'new' : ''}">${tag}</span>
            <ul class="card-desc">${lines}</ul>
          </button>`;
      })
      .join('');
    this.show(
      `<h2 class="heading levelup-title">Niveau ${level}</h2>
       <p class="hint only-desktop">Choisissez une amélioration (clic ou touches 1, 2, 3)</p>
       <p class="hint only-touch">Touchez une amélioration</p>
       <div class="cards">${cards}</div>`,
      'levelup',
    );
    this.choices = offers.map(({ id }) => () => onPick(id));
    // Au doigt, on ignore les touches juste après l'apparition des cartes :
    // le joueur était peut-être en train de diriger le vaisseau à cet endroit.
    const shownAt = performance.now();
    this.root.querySelectorAll<HTMLButtonElement>('.card').forEach((btn) => {
      let pointer = 'mouse';
      btn.addEventListener('pointerdown', (e) => (pointer = e.pointerType));
      btn.addEventListener('click', () => {
        if (pointer === 'touch' && performance.now() - shownAt < CONFIG.touch.cardGuard * 1000) return;
        this.choices[Number(btn.dataset.choice)]?.();
      });
    });
    // Évite qu'une touche maintenue valide un choix par accident : focus différé.
    setTimeout(() => this.root.querySelector<HTMLButtonElement>('.card')?.focus({ preventScroll: true }), 250);
  }

  /** Choix au clavier (index 0, 1, 2). */
  choose(index: number): void {
    this.choices[index]?.();
  }

  gameOver(r: RunResult, actions: GameOverActions): void {
    const record = r.isBest
      ? `<div class="record">Nouveau record !</div>`
      : `<p class="hint">Meilleur score : ${fmt(Math.max(r.previousBest, r.score))}</p>`;
    let challenge = '';
    if (r.scoreToBeat !== null) {
      challenge =
        r.score > r.scoreToBeat
          ? `<p class="verdict win">Défi relevé ! Vous battez ${fmt(r.scoreToBeat)} points.</p>`
          : `<p class="verdict">Il manquait ${fmt(r.scoreToBeat - r.score + 1)} points pour battre ${fmt(r.scoreToBeat)}.</p>`;
    } else if (r.previousBestSameSeed !== null && r.previousBestSameSeed > 0 && !r.isBest) {
      challenge = `<p class="hint">Votre record sur ce défi : ${fmt(Math.max(r.previousBestSameSeed, r.score))}</p>`;
    }
    this.show(`
      <h2 class="heading danger">Vaisseau détruit</h2>
      <p class="mode-tag">${r.modeLabel}</p>
      <div class="final-score">${fmt(r.score)}<span>points</span></div>
      ${record}
      ${challenge}
      <div class="stats">
        <div><span>Survie</span><strong>${formatTime(r.time)}</strong></div>
        <div><span>Niveau atteint</span><strong>${r.level}</strong></div>
        <div><span>Ennemis détruits</span><strong>${fmt(r.kills)}</strong></div>
        <div><span>Boss vaincus</span><strong>${r.bosses}</strong></div>
        <div><span>Détruit par</span><strong>${r.cause}</strong></div>
      </div>
      <div class="menu row">
        <button class="btn" data-action="replay">Rejouer</button>
        <button class="btn secondary" data-action="copy">Copier mon défi</button>
      </div>
      <div class="copy-fallback hidden"><input readonly aria-label="Texte du défi à copier"></div>
      <div class="menu row small">
        <button class="btn secondary" data-action="stats">Statistiques</button>
        <button class="btn secondary" data-action="menu">Menu</button>
      </div>
      <p class="hint only-desktop">Entrée pour rejouer</p>`);
    this.bind('replay', actions.onReplay, true);
    this.bind('stats', actions.onStats);
    this.bind('menu', actions.onMenu);
    const copyBtn = this.root.querySelector<HTMLButtonElement>('[data-action="copy"]')!;
    copyBtn.addEventListener('click', async () => {
      const { ok, text } = await actions.onCopy();
      copyBtn.textContent = ok ? 'Copié !' : 'Copie impossible';
      if (!ok) {
        // Le navigateur refuse : on affiche le texte pour une copie manuelle.
        const box = this.root.querySelector<HTMLDivElement>('.copy-fallback')!;
        const input = box.querySelector('input')!;
        input.value = text;
        box.classList.remove('hidden');
        input.select();
      }
      setTimeout(() => (copyBtn.textContent = 'Copier mon défi'), 2000);
    });
  }

  stats(records: readonly RunRecord[], actions: StatsActions): void {
    this.show(
      `<div class="stats-page">
        <header class="stats-header">
          <h2 class="heading">Statistiques</h2>
          <button class="btn secondary" data-action="back">Retour</button>
        </header>
        ${renderStats(records)}
        ${
          records.length
            ? `<div class="menu row small">
                <button class="btn secondary" data-action="export">Exporter en CSV</button>
                <button class="btn secondary danger" data-action="clear">Effacer l'historique</button>
              </div>`
            : ''
        }
        <div class="chart-tip hidden" role="tooltip"></div>
      </div>`,
      'stats-screen',
    );
    this.bind('back', actions.onBack, true);
    if (!records.length) return;
    this.bind('export', actions.onExport);
    // Effacement en deux temps pour éviter les accidents.
    const clear = this.root.querySelector<HTMLButtonElement>('[data-action="clear"]')!;
    clear.addEventListener('click', () => {
      if (clear.dataset.armed) actions.onClear();
      else {
        clear.dataset.armed = '1';
        clear.textContent = 'Confirmer l\'effacement ?';
      }
    });
    const page = this.root.querySelector<HTMLDivElement>('.stats-page')!;
    bindTooltip(page, page.querySelector('.chart-tip')!);
  }

  private bind(action: string, handler: () => void, focus = false): void {
    const btn = this.root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
    btn.addEventListener('click', handler);
    if (focus) btn.focus({ preventScroll: true });
  }
}
