import { Container, Sprite } from 'pixi.js';
import { CONFIG } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import type { Player } from '../entities/Player';
import { textures } from '../gfx/textures';

class Gem {
  readonly sprite = new Sprite(textures().gem);
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  value = 1;
  /** Une fois attirée, la gemme file vers le joueur quoi qu'il arrive. */
  magnetized = false;
  age = 0;

  constructor(layer: Container) {
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = 'add';
    this.sprite.visible = false;
    layer.addChild(this.sprite);
  }

  setValue(v: number): void {
    const xp = CONFIG.xp;
    const c = CONFIG.colors;
    this.value = v;
    this.sprite.tint = v >= xp.largeValue ? c.gemLarge : v >= xp.mediumValue ? c.gemMedium : c.gemSmall;
    this.sprite.scale.set(v >= xp.largeValue ? 1.6 : v >= xp.mediumValue ? 1.25 : 1);
  }
}

/** Gemmes d'XP lâchées par les ennemis. */
export class Gems {
  readonly layer = new Container();
  private readonly active: Gem[] = [];
  private readonly pool: Pool<Gem>;

  constructor() {
    this.pool = new Pool(() => new Gem(this.layer), CONFIG.pools.gems);
  }

  get count(): number {
    return this.active.length;
  }

  drop(x: number, y: number, value: number): void {
    // Trop de gemmes au sol : on ajoute la valeur à une gemme existante.
    if (this.active.length >= CONFIG.xp.maxGems) {
      const g = this.active[(Math.random() * this.active.length) | 0];
      g.setValue(g.value + value);
      return;
    }
    const g = this.pool.acquire();
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 60;
    g.x = x;
    g.y = y;
    g.vx = Math.cos(a) * v;
    g.vy = Math.sin(a) * v;
    g.magnetized = false;
    g.age = Math.random() * 10;
    g.setValue(value);
    g.sprite.visible = true;
    this.active.push(g);
  }

  /** Attire et ramasse les gemmes ; `onCollect` reçoit la valeur ramassée. */
  update(dt: number, player: Player, magnetRadius: number, onCollect: (value: number) => void): void {
    const speed = CONFIG.xp.gemSpeed;
    const pickup = player.radius + 8;
    const drag = Math.exp(-4 * dt);
    for (let i = this.active.length - 1; i >= 0; i--) {
      const g = this.active[i];
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      if (player.alive && d < pickup) {
        onCollect(g.value);
        g.sprite.visible = false;
        this.pool.release(g);
        swapRemove(this.active, i);
        continue;
      }
      if (player.alive && d < magnetRadius) g.magnetized = true;
      if (g.magnetized && player.alive) {
        // Accélère vers le joueur, de plus en plus vite.
        const pull = speed + g.age * 200;
        g.vx += ((dx / d) * pull - g.vx) * Math.min(1, 10 * dt);
        g.vy += ((dy / d) * pull - g.vy) * Math.min(1, 10 * dt);
      } else {
        g.vx *= drag;
        g.vy *= drag;
      }
      g.age += dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.sprite.position.set(g.x, g.y);
      g.sprite.rotation = Math.sin(g.age * 3) * 0.4;
    }
  }

  /** Attire toutes les gemmes vers le joueur. */
  magnetizeAll(): void {
    for (const g of this.active) g.magnetized = true;
  }

  clear(): void {
    for (const g of this.active) {
      g.sprite.visible = false;
      this.pool.release(g);
    }
    this.active.length = 0;
  }
}
