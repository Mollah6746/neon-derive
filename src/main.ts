import { Application } from 'pixi.js';
import { CONFIG } from './config';
import { Game } from './core/Game';
import './style.css';

async function boot(): Promise<void> {
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: CONFIG.colors.background,
    antialias: false,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    powerPreference: 'high-performance',
  });
  document.getElementById('game')!.appendChild(app.canvas);

  const game = new Game(app);
  // Accès pour les tests automatisés (mode développement uniquement).
  if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;
  app.ticker.add((ticker) => game.tick(ticker.deltaMS / 1000));
}

boot().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML(
    'beforeend',
    '<p style="color:#f6f;font-family:sans-serif;padding:2rem">Impossible de démarrer le jeu (WebGL indisponible ?).</p>',
  );
});
