import { Container } from 'pixi.js';
import { CONFIG, type EnemyKind } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import { SpatialGrid } from '../core/SpatialGrid';
import { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';

const CELL = 64;

/** Gère tous les ennemis actifs : déplacement, séparation, contact avec le joueur. */
export class Enemies {
  readonly layer = new Container();
  readonly active: Enemy[] = [];
  readonly grid = new SpatialGrid<Enemy>(CELL);
  /** Plus grand rayon d'ennemi, pour élargir les recherches dans la grille. */
  readonly maxRadius = Math.max(...Object.values(CONFIG.enemies.types).map((t) => t.radius));
  private readonly pool: Pool<Enemy>;
  private readonly near: Enemy[] = [];

  constructor() {
    this.pool = new Pool(() => new Enemy(this.layer), CONFIG.pools.enemies);
  }

  spawn(kind: EnemyKind, x: number, y: number, hpMult: number): Enemy | null {
    if (this.active.length >= CONFIG.spawn.maxEnemies) return null;
    const e = this.pool.acquire();
    e.init(kind, x, y, hpMult);
    this.active.push(e);
    return e;
  }

  /** Retire un ennemi (appelé après sa destruction). */
  remove(e: Enemy): void {
    const i = this.active.indexOf(e);
    if (i < 0) return;
    e.hide();
    swapRemove(this.active, i);
    this.pool.release(e);
  }

  clear(): void {
    for (const e of this.active) {
      e.hide();
      this.pool.release(e);
    }
    this.active.length = 0;
    this.grid.clear();
  }

  /** Onde de choc : repousse tous les ennemis loin du point (x, y). */
  shockwave(x: number, y: number, force: number): void {
    for (const e of this.active) {
      const dx = e.x - x;
      const dy = e.y - y;
      const d = Math.hypot(dx, dy) || 1;
      const f = force / (1 + d / 250);
      e.kx += (dx / d) * f;
      e.ky += (dy / d) * f;
    }
  }

  rebuildGrid(): void {
    this.grid.clear();
    for (const e of this.active) this.grid.insert(e);
  }

  /**
   * Fait avancer les ennemis. Appelle `onContact` quand l'un d'eux touche le joueur.
   * `target` = null : le joueur est mort, les ennemis dérivent.
   * `spawnRadius` : distance d'apparition, sert à recycler les ennemis distancés.
   */
  update(dt: number, target: Player | null, spawnRadius: number, onContact: (e: Enemy) => void): void {
    const recycle = spawnRadius * CONFIG.spawn.recycleFactor;
    this.rebuildGrid();
    const damping = Math.exp(-CONFIG.enemies.knockbackDamping * dt);
    const sep = CONFIG.enemies.separation;

    for (const e of this.active) {
      let mx = 0;
      let my = 0;
      if (target) {
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > recycle) {
          // Trop loin derrière : on le replace de l'autre côté, devant le joueur.
          e.x = target.x + (dx / d) * spawnRadius;
          e.y = target.y + (dy / d) * spawnRadius;
          e.kx = e.ky = 0;
        }
        mx = (dx / d) * e.speed;
        my = (dy / d) * e.speed;
        if (d < e.radius + target.radius) onContact(e);
      }
      e.x += (mx + e.kx) * dt;
      e.y += (my + e.ky) * dt;
      e.kx *= damping;
      e.ky *= damping;

      // Séparation : on repousse les voisins qui se chevauchent.
      this.grid.query(e.x, e.y, e.radius + this.maxRadius, this.near);
      for (const n of this.near) {
        if (n === e) continue;
        const dx = e.x - n.x;
        const dy = e.y - n.y;
        const min = e.radius + n.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * sep * 0.5;
          e.x += dx * push;
          e.y += dy * push;
        }
      }
      e.sync(dt);
    }
  }
}
