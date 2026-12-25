import { Container, Sprite, Texture } from 'pixi.js';
import { CONFIG, type EnemyKind } from '../config';
import { textures } from '../gfx/textures';
import type { BossBrain } from '../systems/BossBrain';

export class Enemy {
  readonly sprite = new Sprite();
  kind: EnemyKind = 'chaser';
  x = 0;
  y = 0;
  /** Vitesse de déplacement de la dernière image (pour orienter le sprite). */
  vx = 0;
  vy = 0;
  /** Vitesse de recul (s'ajoute au déplacement, puis s'amortit). */
  kx = 0;
  ky = 0;
  hp = 1;
  maxHp = 1;
  radius = 10;
  speed = 0;
  contactDamage = 0;
  score = 0;
  xp = 0;
  knockbackTaken = 1;
  color = 0xffffff;
  flash = 0;
  spin = 0;
  /** Phase propre à chaque ennemi (ondulation de l'essaim). */
  phase = 0;
  /** Compte à rebours avant le prochain tir (tireur). */
  fireTimer = 0;
  /** Comportement spécial (boss uniquement). */
  brain: BossBrain | null = null;
  private normalTex: Texture = Texture.EMPTY;
  private flashTex: Texture = Texture.EMPTY;

  constructor(layer: Container) {
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = 'add';
    this.sprite.visible = false;
    layer.addChild(this.sprite);
  }

  get alive(): boolean {
    return this.hp > 0;
  }

  init(kind: EnemyKind, x: number, y: number, hpMult: number): void {
    const stats = CONFIG.enemies.types[kind];
    const tex = textures().enemies[kind];
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.vx = this.vy = this.kx = this.ky = 0;
    this.maxHp = this.hp = stats.hp * hpMult;
    this.radius = stats.radius;
    this.speed = stats.speed;
    this.contactDamage = stats.contactDamage;
    this.score = stats.score;
    this.xp = stats.xp;
    this.knockbackTaken = stats.knockbackTaken;
    this.color = CONFIG.colors[kind];
    this.flash = 0;
    this.brain = null;
    this.phase = Math.random() * Math.PI * 2;
    this.fireTimer = CONFIG.enemies.shooter.fireInterval * (0.5 + Math.random());
    this.spin = kind === 'boss' ? 0.5 : kind === 'tank' ? 0.6 : (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 1.5);
    this.normalTex = tex.normal;
    this.flashTex = tex.flash;
    this.sprite.texture = this.normalTex;
    this.sprite.rotation = Math.random() * Math.PI;
    this.sprite.scale.set(1);
    this.sprite.visible = true;
  }

  /** Mise à jour de l'affichage (position, rotation, flash d'impact). */
  sync(dt: number, faceX: number, faceY: number): void {
    const sp = this.sprite;
    // `flash` continue de décroître sous 0 : sert de délai avant le prochain flash (boss).
    this.flash -= dt;
    const flashing = this.flash > 0;
    sp.texture = flashing ? this.flashTex : this.normalTex;
    if (this.brain?.aiming) {
      // Le boss vibre et gonfle avant de charger.
      sp.position.set(this.x + (Math.random() - 0.5) * 6, this.y + (Math.random() - 0.5) * 6);
      sp.scale.set(1.08 + Math.random() * 0.04);
    } else {
      sp.position.set(this.x, this.y);
      sp.scale.set(flashing ? (this.kind === 'boss' ? 1.03 : 1.15) : 1);
    }
    if (this.kind === 'swarmer') sp.rotation = Math.atan2(this.vy, this.vx);
    else if (this.kind === 'shooter') sp.rotation = Math.atan2(faceY - this.y, faceX - this.x);
    else sp.rotation += this.spin * dt * (this.brain?.dashing ? 8 : 1);
  }

  /** Déclenche le flash d'impact (le boss ne clignote pas plus de ~8 fois par seconde). */
  hitFlash(): void {
    if (this.kind !== 'boss') this.flash = CONFIG.enemies.hitFlashTime;
    else if (this.flash < -0.08) this.flash = 0.045;
  }

  hide(): void {
    this.sprite.visible = false;
  }
}
