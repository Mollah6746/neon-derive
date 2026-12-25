import { Application, Container } from 'pixi.js';
import { CONFIG } from '../config';
import type { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { Background } from '../gfx/Background';
import { explode } from '../systems/effects';
import { Enemies } from '../systems/Enemies';
import { Particles } from '../systems/Particles';
import { Spawner } from '../systems/Spawner';
import { Weapon } from '../systems/Weapon';
import { Hud } from '../ui/Hud';
import { Screens } from '../ui/Screens';
import { Input } from './Input';

type State = 'title' | 'playing' | 'paused' | 'dying' | 'gameover';

/** Délai entre la destruction du vaisseau et l'écran de fin. */
const DEATH_DELAY = 1.4;

export class Game {
  private state: State = 'title';
  private readonly input = new Input();
  private readonly background = new Background();
  private readonly world = new Container();
  private readonly particles = new Particles();
  private readonly enemies = new Enemies();
  private readonly weapon = new Weapon();
  private readonly spawner = new Spawner();
  private readonly player: Player;
  private readonly hud: Hud;
  private readonly screens: Screens;

  private time = 0;
  private kills = 0;
  private killScore = 0;
  private deathTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fps = 0;

  constructor(private readonly app: Application) {
    const playerLayer = new Container();
    this.player = new Player(playerLayer);
    // Ordre d'affichage : ennemis, projectiles, vaisseau, puis particules par-dessus.
    this.world.addChild(this.enemies.layer, this.weapon.layer, playerLayer, this.particles.layer);
    app.stage.addChild(this.background.view, this.world);

    const ui = document.getElementById('ui')!;
    this.hud = new Hud(ui);
    this.screens = new Screens(ui);

    this.input.onPress('Escape', () => this.togglePause());
    this.input.onPress('Enter', () => {
      if (this.state === 'gameover') this.start();
    });
    this.input.onPress('F3', () => this.hud.toggleDebug());
    if (import.meta.env.DEV) {
      // Test de performance : B fait apparaître 100 ennemis.
      this.input.onPress('KeyB', () => {
        if (this.state === 'playing') {
          this.spawner.burst(100, this.enemies, this.player.x, this.player.y, app.screen.width, app.screen.height);
        }
      });
    }
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.togglePause();
    });

    this.player.sprite.visible = false;
    this.screens.title(() => this.start());
  }

  get score(): number {
    return this.killScore + Math.floor(this.time) * CONFIG.score.perSecond;
  }

  private start(): void {
    this.enemies.clear();
    this.weapon.clear();
    this.particles.clear();
    this.spawner.reset();
    this.player.reset();
    this.time = 0;
    this.kills = 0;
    this.killScore = 0;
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

  private spawnRadius(): number {
    return Math.hypot(this.app.screen.width, this.app.screen.height) / 2 + CONFIG.spawn.spawnMargin;
  }

  private onKill = (e: Enemy): void => {
    this.kills++;
    this.killScore += e.score;
    explode(this.particles, e.x, e.y, e.color);
    this.enemies.remove(e);
  };

  private onContact = (e: Enemy): void => {
    const result = this.player.damage(e.contactDamage);
    if (result === 'dead') {
      explode(this.particles, this.player.x, this.player.y, CONFIG.colors.player, 3);
      explode(this.particles, this.player.x, this.player.y, 0xffffff, 1.5);
      this.enemies.shockwave(this.player.x, this.player.y, CONFIG.player.deathShockwave);
      this.state = 'dying';
      this.deathTimer = DEATH_DELAY;
    } else if (result === 'hit') {
      // Petite gerbe et l'ennemi est repoussé.
      const a = Math.atan2(e.y - this.player.y, e.x - this.player.x);
      e.kx += Math.cos(a) * 400;
      e.ky += Math.sin(a) * 400;
      explode(this.particles, this.player.x, this.player.y, CONFIG.colors.player, 0.4);
    }
  };

  /** Appelé à chaque image avec le temps réel écoulé (secondes). */
  tick(realDt: number): void {
    const dt = Math.min(realDt, CONFIG.maxDelta);
    const { width, height } = this.app.screen;

    if (this.state === 'playing') {
      this.time += dt;
      this.player.update(dt, this.input, this.particles);
      this.spawner.update(dt, this.time, this.enemies, this.player.x, this.player.y, width, height);
      this.enemies.update(dt, this.player, this.spawnRadius(), this.onContact);
      this.enemies.rebuildGrid();
      this.weapon.update(dt, this.player, this.enemies, this.particles, this.onKill);
      this.particles.update(dt);
    } else if (this.state === 'dying' || this.state === 'gameover') {
      // Le monde continue de vivre derrière l'écran de fin.
      this.enemies.update(dt, null, this.spawnRadius(), this.onContact);
      this.enemies.rebuildGrid();
      this.weapon.update(dt, this.player, this.enemies, this.particles, this.onKill);
      this.particles.update(dt);
      if (this.state === 'dying') {
        this.deathTimer -= dt;
        if (this.deathTimer <= 0) {
          this.state = 'gameover';
          this.hud.show(false);
          this.screens.gameOver({ score: this.score, time: this.time, kills: this.kills }, () => this.start());
        }
      }
    }

    // Caméra centrée sur le vaisseau.
    this.world.position.set(width / 2 - this.player.x, height / 2 - this.player.y);
    this.background.update(this.player.x, this.player.y, width, height);
    this.hud.update(this.player.hp, this.player.maxHp, this.time, this.score);
    this.updateFps(realDt);
  }

  private updateFps(realDt: number): void {
    this.fpsAccum += realDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = this.fpsFrames = 0;
      this.hud.setDebug(
        `${this.fps} FPS · ${this.enemies.active.length} ennemis · ${this.weapon.active.length} tirs · ${this.particles.count} particules`,
      );
    }
  }
}
