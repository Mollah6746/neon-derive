import { Application } from 'pixi.js';
import { AudioEngine } from '../audio/AudioEngine';
import { Music } from '../audio/Music';
import { Sfx } from '../audio/sfx';
import { CONFIG } from '../config';
import { Background } from '../gfx/Background';
import { fxOptions } from '../systems/effects';
import type { OfferId, UpgradeId } from '../upgrades/catalog';
import { icon } from '../ui/dom';
import { Hud } from '../ui/Hud';
import { deathCauseLabel } from '../ui/labels';
import { Screens } from '../ui/Screens';
import type { Feedback } from './Feedback';
import { Input } from './Input';
import { Juice } from './Juice';
import { loadSettings, saveSettings, type Settings } from './Settings';
import { World } from './World';

type State = 'title' | 'playing' | 'paused' | 'levelup' | 'dying' | 'gameover';

/** Délai (temps réel) entre la destruction du vaisseau et l'écran de fin. */
const DEATH_DELAY = 1.8;

const ICON_SOUND = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>';
const ICON_MUTED = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>';

/** Chef d'orchestre : états du jeu, interface, caméra, audio. La simulation est dans `World`. */
export class Game {
  private state: State = 'title';
  private readonly settings: Settings = loadSettings();
  private readonly input = new Input();
  private readonly background = new Background();
  private readonly audio = new AudioEngine();
  private readonly sfx = new Sfx(this.audio);
  private readonly music = new Music(this.audio);
  private readonly juice: Juice;
  private readonly world: World;
  private readonly hud: Hud;
  private readonly screens: Screens;
  private readonly muteBtn: HTMLButtonElement;

  private deathTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;

  constructor(private readonly app: Application) {
    const fx: Feedback = {
      sfx: (name) => this.sfx.play(name),
      shake: (a) => this.juice.shake(a),
      freeze: (t) => this.juice.freeze(t),
      slowmo: (s, t) => this.juice.slowmo(s, t),
      flash: (c, a) => this.juice.flash(c, a),
    };
    this.world = new World(
      this.input,
      {
        onPlayerDeath: () => {
          this.state = 'dying';
          this.deathTimer = DEATH_DELAY;
        },
        onSpawnEvent: (ev) => this.hud.announce(ev.type === 'boss' ? `Alerte : ${ev.name}` : 'Nuée en approche !', 3),
        onBossDefeated: () => this.hud.announce('Boss vaincu !', 3),
      },
      fx,
    );
    app.stage.addChild(this.background.view, this.world.view);
    this.juice = new Juice(app.stage, this.settings); // le flash passe au-dessus du monde

    const ui = document.getElementById('ui')!;
    this.hud = new Hud(ui);
    this.screens = new Screens(ui, this.settings, (key, value) => this.setSetting(key, value));
    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'mute-btn';
    this.muteBtn.addEventListener('click', () => this.setSetting('muted', !this.settings.muted));
    ui.appendChild(this.muteBtn);
    this.applySettings();

    this.bindKeys();
    // Les navigateurs n'autorisent le son qu'après une action du joueur.
    const unlock = () => {
      this.audio.unlock();
      this.applySettings();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.togglePause();
    });

    this.screens.title(() => this.start());
  }

  private bindKeys(): void {
    const input = this.input;
    input.onPress('Escape', () => this.togglePause());
    input.onPress('Enter', () => {
      if (this.state === 'gameover') this.start();
    });
    input.onPress('KeyM', () => this.setSetting('muted', !this.settings.muted));
    ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].forEach((code) =>
      input.onPress(code, () => {
        if (this.state === 'levelup') this.screens.choose(Number(code.slice(-1)) - 1);
      }),
    );
    input.onPress('F3', () => this.hud.toggleDebug());
    if (import.meta.env.DEV) {
      // Outils de test : B = 100 ennemis, X = un niveau, K = boss immédiat.
      input.onPress('KeyB', () => this.state === 'playing' && this.world.debugBurst(100));
      input.onPress('KeyX', () => this.state === 'playing' && this.world.debugLevelUp());
      input.onPress('KeyK', () => this.state === 'playing' && this.world.debugBoss());
    }
  }

  // ---------- Réglages ----------

  private setSetting(key: keyof Settings, value: boolean): void {
    this.settings[key] = value;
    saveSettings(this.settings);
    this.applySettings();
    this.screens.refreshSettings();
  }

  private applySettings(): void {
    const s = this.settings;
    this.audio.setMuted(s.muted);
    this.music.setPlaying(s.music);
    fxOptions.flash = s.reduceFlashes ? CONFIG.juice.reducedFlash * 2 : 1;
    this.muteBtn.innerHTML = icon(s.muted ? ICON_MUTED : ICON_SOUND);
    this.muteBtn.classList.toggle('off', s.muted);
    this.muteBtn.title = s.muted ? 'Activer le son (M)' : 'Couper le son (M)';
  }

  // ---------- États ----------

  private start(): void {
    this.sfx.play('click');
    this.world.reset((Math.random() * 2 ** 32) >>> 0);
    this.juice.reset();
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
    if (this.state !== 'levelup') this.sfx.play('levelup');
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
    this.sfx.play('click');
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

  private showGameOver(): void {
    const w = this.world;
    this.state = 'gameover';
    this.hud.show(false);
    this.screens.gameOver(
      {
        score: w.score,
        time: w.time,
        kills: w.kills,
        level: w.level,
        bosses: w.run.bossesDefeated,
        cause: deathCauseLabel(w.run.deathCause, w.run.killerBoss),
      },
      () => this.start(),
    );
  }

  /** Musique : calme au menu, plus riche avec le temps, batterie complète pendant un boss. */
  private musicIntensity(): number {
    if (this.state === 'title' || this.state === 'gameover' || this.state === 'paused') return 0;
    if (this.world.enemies.boss) return 3;
    return this.world.time > 300 ? 2 : 1;
  }

  // ---------- Boucle ----------

  /** Appelé à chaque image avec le temps réel écoulé (secondes). */
  tick(realDt: number): void {
    const { width, height } = this.app.screen;
    const w = this.world;
    // Micro-pauses et ralentis modifient l'écoulement du temps de jeu.
    const timeScale = this.juice.update(realDt, width, height);
    const dt = Math.min(realDt, CONFIG.maxDelta) * timeScale;

    if (dt > 0 && (this.state === 'playing' || this.state === 'dying' || this.state === 'gameover')) {
      w.update(dt, width, height);
    }
    if (this.state === 'playing' && w.pendingLevelUps > 0) this.showLevelUp();
    if (this.state === 'dying') {
      this.deathTimer -= realDt;
      if (this.deathTimer <= 0) this.showGameOver();
    }

    // Caméra centrée sur le vaisseau, décalée par le tremblement.
    const p = w.player;
    const camX = p.x - this.juice.offsetX;
    const camY = p.y - this.juice.offsetY;
    w.view.position.set(width / 2 - camX, height / 2 - camY);
    this.background.update(camX, camY, width, height);

    const boss = w.enemies.boss;
    this.hud.setBoss(boss?.brain?.name ?? null, boss ? boss.hp / boss.maxHp : 0);
    this.hud.update(
      { hp: p.hp, maxHp: p.maxHp, time: w.time, score: w.score, level: w.level, xp: w.xp, xpToNext: w.xpToNext },
      realDt,
    );
    this.music.setIntensity(this.musicIntensity());
    this.updateFps(realDt);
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
