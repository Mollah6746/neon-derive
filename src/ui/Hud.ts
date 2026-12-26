import { CONFIG } from '../config';
import { CATALOG, type UpgradeId } from '../upgrades/catalog';
import { cssColor, icon } from './dom';

/** Affichage en jeu : coque, XP, chrono, score, armes possédées. */
export function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface HudState {
  hp: number;
  maxHp: number;
  time: number;
  score: number;
  level: number;
  xp: number;
  xpToNext: number;
}

export class Hud {
  readonly root: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  private readonly hpText: HTMLDivElement;
  private readonly xpFill: HTMLDivElement;
  private readonly level: HTMLDivElement;
  private readonly time: HTMLDivElement;
  private readonly score: HTMLDivElement;
  private readonly loadout: HTMLDivElement;
  private readonly banner: HTMLDivElement;
  private readonly debug: HTMLDivElement;
  private readonly mode: HTMLDivElement;
  private readonly bossBar: HTMLDivElement;
  private readonly bossName: HTMLDivElement;
  private readonly bossFill: HTMLDivElement;
  private bossKey = '';
  private last = '';
  private bannerTimer = 0;

  constructor(parent: HTMLElement, onPause: () => void) {
    this.root = document.createElement('div');
    this.root.className = 'hud hidden';
    this.root.innerHTML = `
      <div class="xp-bar"><div class="xp-fill"></div></div>
      <div class="hud-left">
        <div class="hud-label">Coque <span class="hp-text"></span></div>
        <div class="hp-bar"><div class="hp-fill"></div></div>
        <div class="hud-level">Niv. 1</div>
        <div class="hud-mode"></div>
      </div>
      <div class="hud-time">0:00</div>
      <div class="boss-bar hidden">
        <div class="boss-name"></div>
        <div class="boss-track"><div class="boss-fill"></div></div>
      </div>
      <div class="hud-score">0</div>
      <button class="pause-btn only-touch" aria-label="Pause">${icon('<path d="M8 5v14M16 5v14"/>')}</button>
      <div class="hud-loadout"></div>
      <div class="hud-banner hidden"></div>
      <div class="hud-debug hidden"></div>`;
    parent.appendChild(this.root);
    const q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
    this.hpFill = q('.hp-fill');
    this.hpText = q('.hp-text');
    this.xpFill = q('.xp-fill');
    this.level = q('.hud-level');
    this.time = q('.hud-time');
    this.score = q('.hud-score');
    this.loadout = q('.hud-loadout');
    this.banner = q('.hud-banner');
    this.debug = q('.hud-debug');
    this.mode = q('.hud-mode');
    this.bossBar = q('.boss-bar');
    this.bossName = q('.boss-name');
    this.bossFill = q('.boss-fill');
    q<HTMLButtonElement>('.pause-btn').addEventListener('click', onPause);
  }

  /** Mode de la partie en cours (« Défi du jour », « Partie libre »…). */
  setMode(label: string): void {
    this.mode.textContent = label;
  }

  /** Barre de vie du boss (null = pas de boss). */
  setBoss(name: string | null, ratio = 0): void {
    const key = name === null ? '' : `${name}|${Math.ceil(ratio * 200)}`;
    if (key === this.bossKey) return;
    this.bossKey = key;
    this.bossBar.classList.toggle('hidden', name === null);
    if (name === null) return;
    this.bossName.textContent = name;
    this.bossFill.style.width = `${Math.max(0, ratio) * 100}%`;
  }

  show(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
  }

  /** Ne touche au DOM que si quelque chose a changé. */
  update(s: HudState, dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner.classList.add('hidden');
    }
    const key = `${Math.ceil(s.hp)}|${s.maxHp}|${Math.floor(s.time)}|${s.score}|${s.level}|${s.xp}`;
    if (key === this.last) return;
    this.last = key;
    this.hpFill.style.width = `${(100 * s.hp) / s.maxHp}%`;
    this.hpFill.classList.toggle('low', s.hp / s.maxHp < 0.3);
    this.hpText.textContent = `${Math.ceil(s.hp)} / ${s.maxHp}`;
    this.xpFill.style.width = `${(100 * s.xp) / s.xpToNext}%`;
    this.level.textContent = `Niv. ${s.level}`;
    this.time.textContent = formatTime(s.time);
    this.score.textContent = s.score.toLocaleString('fr-FR');
  }

  /** Icônes des améliorations possédées, avec leur niveau. */
  setLoadout(owned: readonly UpgradeId[], levelOf: (id: UpgradeId) => number): void {
    this.loadout.innerHTML = owned
      .map((id) => {
        const info = CATALOG[id];
        const lvl = levelOf(id);
        const pips = Array.from({ length: CONFIG.maxUpgradeLevel }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
        return `<div class="slot ${info.kind === 'Arme' ? 'weapon' : ''}" style="--c:${cssColor(info.color)}" title="${info.name}">
          ${icon(info.icon)}<div class="pips">${pips}</div></div>`;
      })
      .join('');
  }

  /** Message temporaire au centre de l'écran. */
  announce(text: string, seconds = 2.2): void {
    this.banner.textContent = text;
    this.banner.classList.remove('hidden');
    // Relance l'animation CSS.
    this.banner.style.animation = 'none';
    void this.banner.offsetWidth;
    this.banner.style.animation = '';
    this.bannerTimer = seconds;
  }

  toggleDebug(): void {
    this.debug.classList.toggle('hidden');
  }

  setDebug(text: string): void {
    if (!this.debug.classList.contains('hidden')) this.debug.textContent = text;
  }
}
