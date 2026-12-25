import { Container } from 'pixi.js';
import { CONFIG, type EnemyKind } from '../config';
import { Pool, swapRemove } from '../core/Pool';
import { SpatialGrid } from '../core/SpatialGrid';
import { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import { BossBrain, type BossEvents } from './BossBrain';

const CELL = 64;

export interface EnemyEvents extends BossEvents {
  /** Un ennemi touche le joueur. */
  onContact(e: Enemy): void;
  /** Un tireur fait feu dans la direction `angle`. */
  onShoot(e: Enemy, angle: number): void;
}

/** Gère tous les ennemis actifs : comportements, séparation, contact avec le joueur. */
export class Enemies {
  readonly layer = new Container();
  readonly active: Enemy[] = [];
  readonly grid = new SpatialGrid<Enemy>(CELL);
  /** Plus grand rayon d'ennemi, pour élargir les recherches dans la grille. */
  readonly maxRadius = Math.max(...Object.values(CONFIG.enemies.types).map((t) => t.radius));
  private readonly pool: Pool<Enemy>;
  private readonly near: Enemy[] = [];
  /** Ennemis détruits pendant l'image, retirés de la liste à un moment sûr. */
  private readonly dead: Enemy[] = [];
  /** Boss en vie, s'il y en a un. */
  boss: Enemy | null = null;

  constructor() {
    this.pool = new Pool(() => new Enemy(this.layer), CONFIG.pools.enemies);
  }

  get count(): number {
    return this.active.length;
  }

  spawn(kind: EnemyKind, x: number, y: number, hpMult: number): Enemy | null {
    if (this.active.length >= CONFIG.spawn.maxEnemies) return null;
    const e = this.pool.acquire();
    e.init(kind, x, y, hpMult);
    this.active.push(e);
    return e;
  }

  /** Fait apparaître le boss n° `index` (ignore la limite d'ennemis). */
  spawnBoss(index: number, x: number, y: number, hpMult: number): Enemy {
    const e = this.pool.acquire();
    e.init('boss', x, y, hpMult);
    e.brain = new BossBrain(index);
    this.active.push(e);
    this.boss = e;
    return e;
  }

  /** Marque un ennemi détruit ; il sera retiré par `flush()`. */
  remove(e: Enemy): void {
    if (e === this.boss) this.boss = null;
    e.hp = 0;
    e.hide();
    this.dead.push(e);
  }

  /** Retire les ennemis détruits (à appeler hors des boucles sur `active`). */
  flush(): void {
    for (const e of this.dead) {
      const i = this.active.indexOf(e);
      if (i >= 0) {
        swapRemove(this.active, i);
        this.pool.release(e);
      }
    }
    this.dead.length = 0;
  }

  clear(): void {
    this.flush();
    for (const e of this.active) {
      e.hide();
      this.pool.release(e);
    }
    this.active.length = 0;
    this.grid.clear();
    this.boss = null;
  }

  /** Ennemis vivants proches du point (x, y), via la grille. */
  query(x: number, y: number, r: number, out: Enemy[]): Enemy[] {
    this.grid.query(x, y, r + this.maxRadius, out);
    let n = 0;
    for (const e of out) {
      if (!e.alive) continue;
      const rr = r + e.radius;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= rr * rr) out[n++] = e;
    }
    out.length = n;
    return out;
  }

  /** Ennemi vivant le plus proche de (x, y) dans `range`, en ignorant `exclude`. */
  nearest(x: number, y: number, range: number, exclude?: ReadonlySet<Enemy>): Enemy | null {
    let best: Enemy | null = null;
    let bestD2 = range * range;
    for (const e of this.active) {
      if (!e.alive || exclude?.has(e)) continue;
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  /** Onde de choc : repousse les ennemis loin du point (x, y). */
  shockwave(x: number, y: number, force: number, radius = Infinity): void {
    for (const e of this.active) {
      const dx = e.x - x;
      const dy = e.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const f = (force * e.knockbackTaken) / (1 + d / 250);
      e.kx += (dx / d) * f;
      e.ky += (dy / d) * f;
    }
  }

  rebuildGrid(): void {
    this.grid.clear();
    for (const e of this.active) if (e.alive) this.grid.insert(e);
  }

  /**
   * Fait agir les ennemis.
   * `target` = null : le joueur est mort, les ennemis dérivent.
   * `spawnRadius` : distance d'apparition, sert à recycler les ennemis distancés.
   */
  update(dt: number, target: Player | null, spawnRadius: number, events: EnemyEvents): void {
    const recycle = spawnRadius * CONFIG.spawn.recycleFactor;
    this.rebuildGrid();
    const damping = Math.exp(-CONFIG.enemies.knockbackDamping * dt);
    const sep = CONFIG.enemies.separation;
    const tx = target?.x ?? 0;
    const ty = target?.y ?? 0;

    for (const e of this.active) {
      if (!e.alive) continue;
      let mx = 0;
      let my = 0;
      if (target) {
        let dx = tx - e.x;
        let dy = ty - e.y;
        let d = Math.hypot(dx, dy) || 1;
        if (d > recycle) {
          // Trop loin derrière : on le replace de l'autre côté, devant le joueur.
          e.x = tx + (dx / d) * spawnRadius;
          e.y = ty + (dy / d) * spawnRadius;
          e.kx = e.ky = 0;
          dx = tx - e.x;
          dy = ty - e.y;
          d = spawnRadius;
        }
        const ux = dx / d;
        const uy = dy / d;
        [mx, my] = e.brain ? e.brain.update(dt, e, ux, uy, events) : this.steer(e, ux, uy, d, dt);
        if (e.kind === 'shooter') this.updateShooter(e, ux, uy, d, dt, events);
        if (d < e.radius + target.radius) events.onContact(e);
      }
      e.vx = mx;
      e.vy = my;
      e.x += (mx + e.kx) * dt;
      e.y += (my + e.ky) * dt;
      e.kx *= damping;
      e.ky *= damping;

      // Séparation : on repousse les voisins qui se chevauchent (les gros bougent moins).
      this.grid.query(e.x, e.y, e.radius + this.maxRadius, this.near);
      for (const n of this.near) {
        if (n === e || !n.alive) continue;
        const dx = e.x - n.x;
        const dy = e.y - n.y;
        const min = e.radius + n.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const weight = n.radius / min; // part du déplacement supportée par e
          const push = ((min - d) / d) * sep * weight;
          e.x += dx * push;
          e.y += dy * push;
        }
      }
      e.sync(dt, tx, ty);
    }
  }

  /** Vitesse voulue selon le type d'ennemi ; (ux, uy) = direction vers le joueur. */
  private steer(e: Enemy, ux: number, uy: number, d: number, dt: number): [number, number] {
    switch (e.kind) {
      case 'swarmer': {
        // Avance en ondulant.
        const { weaveAmplitude, weaveFrequency } = CONFIG.enemies.swarmer;
        e.phase += dt * weaveFrequency;
        const a = Math.sin(e.phase) * weaveAmplitude;
        const c = Math.cos(a);
        const s = Math.sin(a);
        return [(ux * c - uy * s) * e.speed, (ux * s + uy * c) * e.speed];
      }
      case 'shooter': {
        // S'approche, recule, ou tourne autour du joueur pour rester à distance.
        const pref = CONFIG.enemies.shooter.preferredDistance;
        if (d > pref + 40) return [ux * e.speed, uy * e.speed];
        if (d < pref - 40) return [-ux * e.speed * 0.8, -uy * e.speed * 0.8];
        const side = e.phase < Math.PI ? 1 : -1;
        return [-uy * side * e.speed * 0.6, ux * side * e.speed * 0.6];
      }
      default:
        return [ux * e.speed, uy * e.speed];
    }
  }

  private updateShooter(e: Enemy, ux: number, uy: number, d: number, dt: number, events: EnemyEvents): void {
    const cfg = CONFIG.enemies.shooter;
    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && d < cfg.preferredDistance + 200) {
      e.fireTimer = cfg.fireInterval;
      events.onShoot(e, Math.atan2(uy, ux));
    }
  }
}
