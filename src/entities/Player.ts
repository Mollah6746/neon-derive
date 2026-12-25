import { Container, Sprite } from 'pixi.js';
import { CONFIG } from '../config';
import type { Input } from '../core/Input';
import { damp, rand } from '../core/math';
import { textures } from '../gfx/textures';
import type { Particles } from '../systems/Particles';

export class Player {
  readonly sprite = new Sprite(textures().ship);
  readonly radius = CONFIG.player.radius;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  hp: number = CONFIG.player.maxHp;
  maxHp: number = CONFIG.player.maxHp;
  invuln = 0;
  alive = true;
  private trailTimer = 0;
  private clock = 0;

  constructor(layer: Container) {
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = 'add';
    layer.addChild(this.sprite);
  }

  reset(): void {
    this.x = this.y = this.vx = this.vy = 0;
    this.hp = this.maxHp = CONFIG.player.maxHp;
    this.invuln = 0;
    this.alive = true;
    this.sprite.rotation = -Math.PI / 2;
    this.sprite.visible = true;
    this.sprite.alpha = 1;
  }

  update(dt: number, input: Input, particles: Particles, speedMult = 1): void {
    const dir = input.moveVector();
    const speed = CONFIG.player.speed * speedMult;
    const { acceleration } = CONFIG.player;
    this.vx = damp(this.vx, dir.x * speed, acceleration, dt);
    this.vy = damp(this.vy, dir.y * speed, acceleration, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const moving = Math.hypot(this.vx, this.vy) > 20;
    if (moving) this.sprite.rotation = Math.atan2(this.vy, this.vx);

    this.clock += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.sprite.alpha = this.invuln > 0 && Math.sin(this.clock * 45) > 0 ? 0.3 : 1;
    this.sprite.position.set(this.x, this.y);

    // Traînée du réacteur
    this.trailTimer -= dt;
    if (moving && this.trailTimer <= 0) {
      this.trailTimer = CONFIG.player.trailInterval;
      const back = this.sprite.rotation + Math.PI;
      const bx = this.x + Math.cos(back) * this.radius * 0.6;
      const by = this.y + Math.sin(back) * this.radius * 0.6;
      particles.emit({
        kind: 'dot',
        x: bx + rand(-2, 2),
        y: by + rand(-2, 2),
        vx: Math.cos(back) * 40,
        vy: Math.sin(back) * 40,
        life: 0.35,
        size: 16,
        endSize: 4,
        color: CONFIG.colors.player,
        alpha: 0.6,
      });
    }
  }

  heal(amount: number): void {
    if (this.alive) this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  /** Inflige des dégâts. 'none' si le vaisseau est invulnérable. */
  damage(amount: number): 'none' | 'hit' | 'dead' {
    if (this.invuln > 0 || !this.alive) return 'none';
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = CONFIG.player.invulnTime;
    if (this.hp <= 0) {
      this.alive = false;
      this.sprite.visible = false;
      return 'dead';
    }
    return 'hit';
  }
}
