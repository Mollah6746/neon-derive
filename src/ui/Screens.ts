import { formatTime } from './Hud';

export interface RunResult {
  score: number;
  time: number;
  kills: number;
}

/** Écrans superposés au jeu : titre, pause, fin de partie. */
export class Screens {
  private readonly root: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'screen hidden';
    parent.appendChild(this.root);
  }

  hide(): void {
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
  }

  private show(html: string): void {
    this.root.innerHTML = html;
    this.root.classList.remove('hidden');
  }

  title(onPlay: () => void): void {
    this.show(`
      <h1 class="title">NÉON <span>DÉRIVE</span></h1>
      <p class="subtitle">Survivez à la nuée.</p>
      <button class="btn" data-action="play">Jouer</button>
      <div class="help">
        <div><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : se déplacer</div>
        <div>Le tir est automatique</div>
        <div><kbd>Échap</kbd> : pause</div>
      </div>`);
    this.bind('play', onPlay);
  }

  pause(onResume: () => void): void {
    this.show(`
      <h2 class="heading">Pause</h2>
      <button class="btn" data-action="resume">Reprendre</button>
      <p class="hint">Échap pour reprendre</p>`);
    this.bind('resume', onResume);
  }

  gameOver(r: RunResult, onReplay: () => void): void {
    this.show(`
      <h2 class="heading danger">Vaisseau détruit</h2>
      <div class="stats">
        <div><span>Score</span><strong>${r.score.toLocaleString('fr-FR')}</strong></div>
        <div><span>Survie</span><strong>${formatTime(r.time)}</strong></div>
        <div><span>Ennemis détruits</span><strong>${r.kills}</strong></div>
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
