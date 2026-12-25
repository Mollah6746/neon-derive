import { CONFIG } from '../config';
import type { Enemy } from '../entities/Enemy';

export type BossAction = 'ring' | 'spiral' | 'telegraph' | 'dash' | 'summon';

/** Ce que le cerveau du boss peut demander au monde. */
export interface BossEvents {
  /** Tir de boss dans la direction `angle`. */
  onBossShot(e: Enemy, angle: number, speed: number): void;
  /** Début d'une attaque (sons, tremblements, annonce visuelle). */
  onBossAction(e: Enemy, action: BossAction, angle: number): void;
}

type Phase = 'move' | 'spiral' | 'telegraph' | 'dash';

/** Cycle d'attaques, identique pour tous (pas de hasard : le boss est lisible). */
const PATTERN: BossAction[] = ['ring', 'telegraph', 'spiral', 'summon', 'telegraph', 'ring', 'spiral', 'telegraph'];

/**
 * Comportement du boss : il avance lentement, puis enchaîne ses attaques.
 * Plus le numéro du boss est élevé, plus ses attaques sont fournies.
 */
export class BossBrain {
  readonly name: string;
  private phase: Phase = 'move';
  private timer = 2;
  private next = 0;
  private spiralAngle = 0;
  private spiralAcc = 0;
  private dashAngle = 0;

  constructor(readonly index: number) {
    const names = CONFIG.boss.names;
    const base = names[(index - 1) % names.length];
    const lap = Math.floor((index - 1) / names.length);
    this.name = lap > 0 ? `${base} ${lap + 1}` : base;
  }

  /** Renvoie la vitesse voulue ; (ux, uy) = direction vers le joueur. */
  update(dt: number, e: Enemy, ux: number, uy: number, events: BossEvents): [number, number] {
    const cfg = CONFIG.boss;
    const enraged = e.hp < e.maxHp / 2;
    this.timer -= dt;

    switch (this.phase) {
      case 'move':
        if (this.timer <= 0) this.startAttack(e, ux, uy, events);
        return [ux * e.speed, uy * e.speed];

      case 'spiral': {
        // Deux (ou plus) bras de tirs qui tournent.
        const sp = cfg.spiral;
        this.spiralAngle += sp.turnSpeed * dt;
        this.spiralAcc += dt * sp.rate * (enraged ? 1.4 : 1);
        while (this.spiralAcc >= 1) {
          this.spiralAcc -= 1;
          const arms = sp.arms + (this.index > 2 ? 1 : 0);
          for (let k = 0; k < arms; k++) {
            events.onBossShot(e, this.spiralAngle + (k * Math.PI * 2) / arms, sp.speed);
          }
        }
        if (this.timer <= 0) this.rest(enraged);
        return [ux * e.speed * 0.3, uy * e.speed * 0.3];
      }

      case 'telegraph':
        // Le boss vise et tremble avant de charger.
        this.dashAngle = Math.atan2(uy, ux);
        if (this.timer <= 0) {
          this.phase = 'dash';
          this.timer = cfg.dash.duration;
          events.onBossAction(e, 'dash', this.dashAngle);
        }
        return [0, 0];

      case 'dash':
        if (this.timer <= 0) this.rest(enraged);
        return [Math.cos(this.dashAngle) * cfg.dash.speed, Math.sin(this.dashAngle) * cfg.dash.speed];
    }
  }

  private startAttack(e: Enemy, ux: number, uy: number, events: BossEvents): void {
    const cfg = CONFIG.boss;
    const action = PATTERN[this.next++ % PATTERN.length];
    const aim = Math.atan2(uy, ux);
    events.onBossAction(e, action, aim);
    switch (action) {
      case 'ring': {
        const n = cfg.ring.shots + cfg.ring.shotsPerBoss * (this.index - 1);
        const offset = aim + Math.PI / n;
        for (let i = 0; i < n; i++) events.onBossShot(e, offset + (i / n) * Math.PI * 2, cfg.ring.speed);
        this.rest(e.hp < e.maxHp / 2);
        break;
      }
      case 'spiral':
        this.phase = 'spiral';
        this.timer = cfg.spiral.duration;
        this.spiralAngle = aim;
        this.spiralAcc = 0;
        break;
      case 'telegraph':
        this.phase = 'telegraph';
        this.timer = cfg.dash.telegraph;
        break;
      case 'summon':
        this.rest(e.hp < e.maxHp / 2);
        break;
      case 'dash':
        break;
    }
  }

  private rest(enraged: boolean): void {
    this.phase = 'move';
    this.timer = enraged ? CONFIG.boss.enragedPause : CONFIG.boss.pauseBetween;
  }

  /** Vrai pendant la visée avant une charge (pour l'effet visuel). */
  get aiming(): boolean {
    return this.phase === 'telegraph';
  }

  get dashing(): boolean {
    return this.phase === 'dash';
  }
}
