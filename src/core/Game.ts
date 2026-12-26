import { Application } from 'pixi.js';
import { AudioEngine } from '../audio/AudioEngine';
import { Music } from '../audio/Music';
import { Sfx } from '../audio/sfx';
import { CONFIG } from '../config';
import {
  formatDate,
  modeLabel,
  randomFreeMode,
  readIncoming,
  sameMode,
  seedOf,
  shareUrl,
  todayKey,
  type IncomingChallenge,
  type RunMode,
} from '../data/challenge';
import { download, recordsToCsv } from '../data/csv';
import { recordKey, Records, type RunRecord } from '../data/Records';
import { Background } from '../gfx/Background';
import { fxOptions } from '../systems/effects';
import { WEAPON_IDS, type OfferId, type UpgradeId, type WeaponId } from '../upgrades/catalog';
import { copyText } from '../ui/clipboard';
import { icon } from '../ui/dom';
import { formatTime, Hud } from '../ui/Hud';
import { deathCauseLabel } from '../ui/labels';
import { newYearGreeting, Screens } from '../ui/Screens';
import type { Feedback } from './Feedback';
import { Input } from './Input';
import { Juice } from './Juice';
import { clamp } from './math';
import { loadSettings, saveSettings, settingOn, type Settings } from './Settings';
import { Joystick, prefersTouch } from './Touch';
import { World } from './World';

type State = 'title' | 'playing' | 'paused' | 'levelup' | 'dying' | 'gameover' | 'stats';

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
  private readonly records = new Records();
  /** Défi reçu par lien (?defi=… ou ?graine=…). */
  private readonly incoming: IncomingChallenge | null = readIncoming();
  private mode: RunMode = randomFreeMode();
  /** Où revenir en quittant la page de statistiques. */
  private statsReturn: () => void = () => this.showTitle();

  private deathTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;

  // ---------- Tactile ----------
  private readonly joystick: Joystick;
  /** Vrai sur téléphone ou tablette (ou dès qu'on touche l'écran du doigt). */
  private touch = false;
  /** Palier de qualité actuel (index dans CONFIG.touch.qualitySteps). */
  private quality = 0;
  private qualityTime = 0;
  private qualityFrames = 0;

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
    this.hud = new Hud(ui, () => {
      if (this.state === 'playing' || this.state === 'paused') this.togglePause();
    });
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
    // Téléphone : changement d'application ou écran verrouillé.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.togglePause();
    });

    this.joystick = new Joystick(document.getElementById('game')!, ui);
    this.input.setAnalog(() => this.joystick.vector());
    this.setTouch(prefersTouch());
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !this.touch) this.setTouch(true);
    });

    this.showTitle();
  }

  private bindKeys(): void {
    const input = this.input;
    input.onPress('Escape', () => {
      if (this.state === 'stats') this.statsReturn();
      else this.togglePause();
    });
    input.onPress('Enter', () => {
      if (this.state === 'gameover') this.replay();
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

  /** Mode tactile : textes et boutons adaptés (voir les classes only-touch / only-desktop). */
  private setTouch(on: boolean): void {
    this.touch = on;
    document.body.classList.toggle('touch', on);
  }

  /**
   * Téléphone peu fluide : on allège les particules, puis la résolution.
   * Jamais sur ordinateur, et seulement pendant une partie (mesure représentative).
   */
  private adaptQuality(realDt: number): void {
    const steps = CONFIG.touch.qualitySteps;
    if (!this.touch || this.state !== 'playing' || this.quality >= steps.length - 1) return;
    this.qualityTime += realDt;
    this.qualityFrames++;
    if (this.qualityTime < CONFIG.touch.sampleSeconds) return;
    const fps = this.qualityFrames / this.qualityTime;
    this.qualityTime = this.qualityFrames = 0;
    if (fps >= CONFIG.touch.minFps) return;
    this.quality++;
    fxOptions.particles = steps[this.quality];
    if (this.quality === steps.length - 1) {
      const { width, height } = this.app.screen;
      this.app.renderer.resize(width, height, 1);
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
    // Le mode Nouvel An s'applique tout de suite, même en pleine partie.
    this.world.newYear = settingOn(s, 'newYear');
    document.body.classList.toggle('new-year', this.world.newYear);
    this.hud.setMode(this.modeText());
    this.muteBtn.innerHTML = icon(s.muted ? ICON_MUTED : ICON_SOUND);
    this.muteBtn.classList.toggle('off', s.muted);
    this.muteBtn.title = s.muted ? 'Activer le son (M)' : 'Couper le son (M)';
  }

  // ---------- États ----------

  private showTitle(): void {
    this.state = 'title';
    this.hud.show(false);
    const today = todayKey();
    const inc = this.incoming;
    this.screens.title(
      {
        best: this.records.best(),
        dailyLabel: formatDate(today),
        dailyBest: this.records.bestFor({ kind: 'defi', date: today }),
        incoming: inc && {
          label: inc.mode.kind === 'defi' ? `défi du ${formatDate(inc.mode.date)}` : 'mêmes vagues que sa partie',
          scoreToBeat: inc.scoreToBeat,
        },
      },
      {
        onDaily: () => this.start({ kind: 'defi', date: today }),
        onFree: () => this.start(randomFreeMode()),
        onStats: () => this.showStats(() => this.showTitle()),
        onIncoming: () => inc && this.start(inc.mode),
      },
    );
  }

  private start(mode: RunMode): void {
    this.sfx.play('click');
    this.mode = mode;
    this.world.reset(seedOf(mode));
    this.juice.reset();
    this.refreshLoadout();
    this.hud.setMode(this.modeText());
    this.state = 'playing';
    this.screens.hide();
    this.hud.show(true);
    if (this.world.newYear) this.hud.announce(newYearGreeting(), 3);
  }

  /** Rejouer : même défi (du jour ou reçu par lien), sinon nouvelle partie libre. */
  private replay(): void {
    const keep = this.mode.kind === 'defi' || (this.incoming && sameMode(this.incoming.mode, this.mode));
    this.start(keep ? this.mode : randomFreeMode());
  }

  private modeText(): string {
    return modeLabel(this.mode) + (this.world.newYear ? ' · Nouvel An' : '');
  }

  private quitToMenu(): void {
    this.world.reset(seedOf(this.mode));
    this.world.player.sprite.visible = false;
    this.showTitle();
  }

  private togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.screens.pause(
        () => this.togglePause(),
        () => this.quitToMenu(),
      );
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

    const weapons: Partial<Record<WeaponId, number>> = {};
    for (const id of WEAPON_IDS) if (w.loadout.level(id) > 0) weapons[id] = w.loadout.level(id);
    const record: RunRecord = {
      playedAt: new Date().toISOString(),
      mode: this.mode.kind,
      challenge: recordKey(this.mode),
      score: w.score,
      time: w.time,
      level: w.level,
      kills: w.kills,
      bosses: w.run.bossesDefeated,
      cause: w.run.deathCause,
      killerBoss: w.run.killerBoss,
      weapons,
      damage: { ...w.run.damageBySource },
    };
    const saved = this.records.add(record, this.mode);
    const inc = this.incoming;
    this.showGameOverScreen(record, {
      modeLabel: modeLabel(this.mode),
      score: record.score,
      time: record.time,
      kills: record.kills,
      level: record.level,
      bosses: record.bosses,
      cause: deathCauseLabel(record.cause, record.killerBoss),
      isBest: saved.isBest,
      previousBest: saved.previousBest,
      previousBestSameSeed: this.mode.kind === 'defi' ? saved.previousBestSameSeed : null,
      scoreToBeat: inc && sameMode(inc.mode, this.mode) ? inc.scoreToBeat : null,
    });
  }

  private showGameOverScreen(record: RunRecord, result: Parameters<Screens['gameOver']>[0]): void {
    this.state = 'gameover';
    const mode = this.mode;
    this.screens.gameOver(result, {
      onReplay: () => this.replay(),
      onCopy: async () => {
        const text = this.challengeText(mode, record);
        return { ok: await copyText(text), text };
      },
      onStats: () => this.showStats(() => this.showGameOverScreen(record, result)),
      onMenu: () => this.quitToMenu(),
    });
  }

  /** Texte partagé par « Copier mon défi » : score + lien pour rejouer les mêmes vagues. */
  private challengeText(mode: RunMode, r: RunRecord): string {
    const where = mode.kind === 'defi' ? `Défi du ${formatDate(mode.date)}` : 'Partie libre';
    const bosses = r.bosses > 0 ? `, ${r.bosses} boss vaincu${r.bosses > 1 ? 's' : ''}` : '';
    return (
      `Néon Dérive · ${where} : ${r.score.toLocaleString('fr-FR')} points ` +
      `(survie ${formatTime(r.time)}${bosses}). Saurez-vous faire mieux ? ${shareUrl(mode, r.score)}`
    );
  }

  private showStats(back: () => void): void {
    this.state = 'stats';
    this.statsReturn = back;
    this.hud.show(false);
    this.screens.stats(this.records.all(), {
      onBack: back,
      onExport: () => download(`neon-derive-statistiques-${todayKey()}.csv`, recordsToCsv(this.records.all())),
      onClear: () => {
        this.records.clear();
        this.showStats(back);
      },
    });
  }

  /** Musique : calme au menu, plus riche avec le temps, batterie complète pendant un boss. */
  private musicIntensity(): number {
    if (this.state === 'title' || this.state === 'gameover' || this.state === 'paused' || this.state === 'stats') return 0;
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

    // Taille du terrain visible, en unités du monde (plus grande si la caméra recule).
    const viewZoom = this.zoom(width, height);
    const viewW = width / viewZoom;
    const viewH = height / viewZoom;
    if (dt > 0 && (this.state === 'playing' || this.state === 'dying' || this.state === 'gameover')) {
      w.update(dt, viewW, viewH);
    } else if (this.state === 'title' || this.state === 'stats' || this.state === 'levelup') {
      // Les effets visuels continuent derrière les menus (feux d'artifice, bouquet final).
      w.updateDecor(Math.min(realDt, CONFIG.maxDelta), viewW, viewH, this.state !== 'levelup');
    }
    if (this.state === 'playing' && w.pendingLevelUps > 0) this.showLevelUp();
    if (this.state === 'dying') {
      this.deathTimer -= realDt;
      if (this.deathTimer <= 0) this.showGameOver();
    }

    // Le joystick ne sert que pendant la partie.
    const canMove = this.state === 'playing';
    if (this.joystick.enabled && !canMove) this.joystick.release();
    this.joystick.enabled = canMove;
    this.adaptQuality(realDt);

    // Caméra centrée sur le vaisseau, décalée par le tremblement.
    const p = w.player;
    const camX = p.x - this.juice.offsetX;
    const camY = p.y - this.juice.offsetY;
    const zoom = this.zoom(width, height);
    w.view.scale.set(zoom);
    w.view.position.set(width / 2 - camX * zoom, height / 2 - camY * zoom);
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

  /** Petit écran tactile : la caméra recule pour garder assez de terrain visible. Toujours 1 sur ordinateur. */
  private zoom(width: number, height: number): number {
    if (!this.touch) return 1;
    const { referenceShortSide, minZoom } = CONFIG.touch;
    return clamp(Math.min(width, height) / referenceShortSide, minZoom, 1);
  }

  private updateFps(realDt: number): void {
    this.fpsAccum += realDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = this.fpsFrames = 0;
      const w = this.world;
      this.hud.setDebug(
        `${fps} FPS · ${w.enemies.count} ennemis · ${w.gems.count} gemmes · ${w.particles.count} particules` +
          (this.touch ? ` · qualité ${Math.round(fxOptions.particles * 100)} %` : ''),
      );
    }
  }
}
