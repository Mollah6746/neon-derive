/** Affichage en jeu : barre de vie, chrono, score. */
export function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class Hud {
  readonly root: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  private readonly time: HTMLDivElement;
  private readonly score: HTMLDivElement;
  private readonly debug: HTMLDivElement;
  private last = '';

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud hidden';
    this.root.innerHTML = `
      <div class="hud-left">
        <div class="hud-label">Coque</div>
        <div class="hp-bar"><div class="hp-fill"></div></div>
      </div>
      <div class="hud-time">0:00</div>
      <div class="hud-score">0</div>
      <div class="hud-debug hidden"></div>`;
    parent.appendChild(this.root);
    this.hpFill = this.root.querySelector('.hp-fill')!;
    this.time = this.root.querySelector('.hud-time')!;
    this.score = this.root.querySelector('.hud-score')!;
    this.debug = this.root.querySelector('.hud-debug')!;
  }

  show(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
  }

  /** Ne touche au DOM que si quelque chose a changé. */
  update(hp: number, maxHp: number, time: number, score: number): void {
    const key = `${Math.ceil(hp)}|${Math.floor(time)}|${score}`;
    if (key === this.last) return;
    this.last = key;
    this.hpFill.style.width = `${(100 * hp) / maxHp}%`;
    this.hpFill.classList.toggle('low', hp / maxHp < 0.3);
    this.time.textContent = formatTime(time);
    this.score.textContent = score.toLocaleString('fr-FR');
  }

  toggleDebug(): void {
    this.debug.classList.toggle('hidden');
  }

  setDebug(text: string): void {
    if (!this.debug.classList.contains('hidden')) this.debug.textContent = text;
  }
}
