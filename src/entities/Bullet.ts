import { Container, Sprite } from 'pixi.js';
import type { Enemy } from './Enemy';
import { textures } from '../gfx/textures';

export class Bullet {
  readonly sprite: Sprite;
  /** Ennemis déjà touchés (pour la perforation). */
  readonly hits = new Set<Enemy>();
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  life = 0;
  damage = 0;
  /** Nombre d'ennemis que le tir peut encore traverser. */
  pierce = 0;

  constructor(layer: Container) {
    const t = textures();
    this.sprite = new Sprite(t.bullet);
    this.sprite.anchor.set(t.bulletAnchorX, 0.5);
    this.sprite.blendMode = 'add';
    this.sprite.visible = false;
    layer.addChild(this.sprite);
  }

  init(x: number, y: number, angle: number, speed: number, life: number, damage: number, pierce: number): void {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = life;
    this.damage = damage;
    this.pierce = pierce;
    this.hits.clear();
    this.sprite.rotation = angle;
    this.sprite.position.set(x, y);
    this.sprite.visible = true;
  }
}
