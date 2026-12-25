import { Container, Sprite } from 'pixi.js';
import { textures } from '../gfx/textures';

export class Bullet {
  readonly sprite: Sprite;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  life = 0;
  damage = 0;

  constructor(layer: Container) {
    const t = textures();
    this.sprite = new Sprite(t.bullet);
    this.sprite.anchor.set(t.bulletAnchorX, 0.5);
    this.sprite.blendMode = 'add';
    this.sprite.visible = false;
    layer.addChild(this.sprite);
  }

  init(x: number, y: number, angle: number, speed: number, life: number, damage: number): void {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = life;
    this.damage = damage;
    this.sprite.rotation = angle;
    this.sprite.position.set(x, y);
    this.sprite.visible = true;
  }
}
