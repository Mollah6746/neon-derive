import { Application } from 'pixi.js';
import { CONFIG } from '../config';
import { Background } from '../gfx/Background';
import type { OfferId, UpgradeId } from '../upgrades/catalog';
import { Hud } from '../ui/Hud';
import { deathCauseLabel } from '../ui/labels';
import { Screens } from '../ui/Screens';
import { Input } from './Input';
import { World } from './World';

type State = 'title' | 'playing' | 'paused' | 'levelup' | 'dying' | 'gameover';

/** Délai entre la destruction du vaisseau et l'écran de fin. */
const DEATH_DELAY = 1.4;

/** Chef d'orchestre : états du jeu, interface, caméra. La simulation est dans `World`. */
export class Game {
  private state: State = 'title';
  private readonly input = new Input();
  private readonly background = new Background();
  private readonly world: World;
  private readonly hud: Hud;
  private readonly screens: Screens;

  private deathTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;

  constructor(private readonly app: Application) {
    this.world = new World(this.input, {
      onPlayerDeath: () => {
        this.state = 'dying';
        this.deathTimer = DEATH_DELAY;
      },
      // Le choix d'amélioration s'affiche à la fin de l'image en cours (voir tick).
      onLevelUp: () => {},
      onSwarm: () => this.hud.announce('Nuée en approche !'),
    });
    app.stage.addChild(this.background.view, this.world.view);

    const ui = document.getElementById('ui')!;
    this.hud = new Hud(ui);
    this.screens = new Screens(ui);

    this.input.onPress('Escape', () => this.togglePause());
    this.input.onPress('Enter', () => {
      if (this.state === 'gameover') this.start();
    });
    ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].forEach((code) =>
      this.input.onPress(code, () => {
        if (this.state === 'levelup') this.screens.choose(Number(code.slice(-1)) - 1);
      }),
    );
    this.input.onPress('F3', () => this.hud.toggleDebug());
    if (import.meta.env.DEV) {
      // Outils de test : B = 100 ennemis, X = un niveau de plus.
      this.input.onPress('KeyB', () => {
        if (this.state === 'playing') this.world.debugBurst(100);
      });
      this.input.onPress('KeyX', () => {
        if (this.state === 'playing') this.world.debugLevelUp();
      });
    }
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.togglePause();
    });

    this.screens.title(() => this.start());
  }

  private start(): void {
    this.world.reset((Math.random() * 2 ** 32) >>> 0);
    this.refreshLoadout();
    this.state = 'playing';
    this.screens.hide();
    this.hud.show(true);
  }

  private togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.screens.pause(() => this.togglePause());
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.screens.hide();
    }
  }

  private showLevelUp(): void {
    this.state = 'levelup';
    const level = this.world.level - this.world.pendingLevelUps + 1;
    const offers = this.world.offers().map((id) => ({
      id,
      nextLevel: id === 'heal' || id === 'bonus' ? 1 : this.world.loadout.level(id) + 1,
    }));
    this.screens.levelUp(level, offers, (id) => this.pick(id));
  }

  private pick(id: OfferId): void {
    if (this.state !== 'levelup') return;
    this.world.applyOffer(id);
    this.refreshLoadout();
    if (this.world.pendingLevelUps > 0) {
      this.showLevelUp();
    } else {
      this.state = 'playing';
      this.screens.hide();
    }
  }

  private refreshLoadout(): void {
    const l = this.world.loadout;
    this.hud.setLoadout(l.owned, (id: UpgradeId) => l.level(id));
  }

  /** Appelé à chaque image avec le temps réel écoulé (secondes). */
  tick(realDt: number): void {
    const dt = Math.min(realDt, CONFIG.maxDelta);
    const { width, height } = this.app.screen;
    const w = this.world;

    if (this.state === 'playing' || this.state === 'dying' || this.state === 'gameover') {
      w.update(dt, width, height);
    }
    if (this.state === 'playing' && w.pendingLevelUps > 0) this.showLevelUp();
    if (this.state === 'dying') {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) this.showGameOver();
    }

    // Caméra centrée sur le vaisseau.
    const p = w.player;
    w.view.position.set(width / 2 - p.x, height / 2 - p.y);
    this.background.update(p.x, p.y, width, height);
    this.hud.update(
      { hp: p.hp, maxHp: p.maxHp, time: w.time, score: w.score, level: w.level, xp: w.xp, xpToNext: w.xpToNext },
      realDt,
    );
    this.updateFps(realDt);
  }

  private showGameOver(): void {
    const w = this.world;
    this.state = 'gameover';
    this.hud.show(false);
    this.screens.gameOver(
      { score: w.score, time: w.time, kills: w.kills, level: w.level, cause: deathCauseLabel(w.run.deathCause) },
      () => this.start(),
    );
  }

  private updateFps(realDt: number): void {
    this.fpsAccum += realDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = this.fpsFrames = 0;
      const w = this.world;
      this.hud.setDebug(
        `${fps} FPS · ${w.enemies.count} ennemis · ${w.gems.count} gemmes · ${w.particles.count} particules`,
      );
    }
  }
}
