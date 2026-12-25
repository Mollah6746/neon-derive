import type { Settings } from '../core/Settings';
import { CATALOG, describe, type OfferId } from '../upgrades/catalog';
import { cssColor, icon } from './dom';
import { formatTime } from './Hud';

export interface RunResult {
  score: number;
  time: number;
  kills: number;
  level: number;
  bosses: number;
  cause: string;
}

const SETTING_LABELS: [keyof Settings, string, boolean][] = [
  // [réglage, libellé, coché quand le réglage vaut false ?]
  ['muted', 'Son', true],
  ['music', 'Musique', false],
  ['reduceFlashes', 'Réduire les flashs', false],
  ['reduceShake', 'Réduire les tremblements', false],
];

export interface Offer {
  id: OfferId;
  /** Niveau qu'atteindra l'amélioration si elle est choisie (1 = nouvelle). */
  nextLevel: number;
}

/** Écrans superposés au jeu : titre, pause, choix d'amélioration, fin de partie. */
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
      const on = inverted ? !this.settings[key] : this.settings[key];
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
      if (input) input.checked = inverted ? !this.settings[key] : this.settings[key];
    }
  }

  title(onPlay: () => void): void {
    this.show(`
      <h1 class="title">NÉON <span>DÉRIVE</span></h1>
      <p class="subtitle">Survivez à la nuée.</p>
      <button class="btn" data-action="play">Jouer</button>
      <div class="help">
        <div><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : se déplacer</div>
        <div>Le tir est automatique. Ramassez l'XP pour choisir des améliorations.</div>
        <div><kbd>Échap</kbd> : pause · <kbd>M</kbd> : couper le son</div>
      </div>
      ${this.settingsHtml()}`);
    this.bind('play', onPlay);
  }

  pause(onResume: () => void): void {
    this.show(`
      <h2 class="heading">Pause</h2>
      <button class="btn" data-action="resume">Reprendre</button>
      <p class="hint">Échap pour reprendre</p>
      ${this.settingsHtml()}`);
    this.bind('resume', onResume);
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
       <p class="hint">Choisissez une amélioration (clic ou touches 1, 2, 3)</p>
       <div class="cards">${cards}</div>`,
      'levelup',
    );
    this.choices = offers.map(({ id }) => () => onPick(id));
    this.root.querySelectorAll<HTMLButtonElement>('.card').forEach((btn) => {
      btn.addEventListener('click', () => this.choices[Number(btn.dataset.choice)]?.());
    });
    // Évite qu'une touche maintenue valide un choix par accident : focus différé.
    setTimeout(() => this.root.querySelector<HTMLButtonElement>('.card')?.focus({ preventScroll: true }), 250);
  }

  /** Choix au clavier (index 0, 1, 2). */
  choose(index: number): void {
    this.choices[index]?.();
  }

  gameOver(r: RunResult, onReplay: () => void): void {
    this.show(`
      <h2 class="heading danger">Vaisseau détruit</h2>
      <div class="stats">
        <div><span>Score</span><strong>${r.score.toLocaleString('fr-FR')}</strong></div>
        <div><span>Survie</span><strong>${formatTime(r.time)}</strong></div>
        <div><span>Niveau atteint</span><strong>${r.level}</strong></div>
        <div><span>Ennemis détruits</span><strong>${r.kills}</strong></div>
        <div><span>Boss vaincus</span><strong>${r.bosses}</strong></div>
        <div><span>Détruit par</span><strong>${r.cause}</strong></div>
      </div>
      <button class="btn" data-action="replay">Rejouer</button>
      <p class="hint">ou appuyez sur Entrée</p>`);
    this.bind('replay', onReplay);
  }

  private bind(action: string, handler: () => void): void {
    const btn = this.root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
    btn.addEventListener('click', handler);
    btn.focus();
  }
}
