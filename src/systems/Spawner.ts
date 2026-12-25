import { CONFIG } from '../config';
import type { Enemies } from './Enemies';

/** Fait apparaître les ennemis hors écran, de plus en plus vite au fil du temps. */
export class Spawner {
  private timer = 0;

  reset(): void {
    this.timer = 0.5;
  }

  update(dt: number, elapsed: number, enemies: Enemies, px: number, py: number, screenW: number, screenH: number): void {
    const s = CONFIG.spawn;
    const minutes = elapsed / 60;
    this.timer -= dt;
    if (this.timer > 0) return;

    this.timer = Math.max(s.minInterval, s.startInterval * Math.pow(s.intervalDecayPerMinute, minutes));
    const group = 1 + Math.floor(minutes * s.groupGrowthPerMinute);
    const hpMult = 1 + minutes * s.hpGrowthPerMinute;
    const radius = Math.hypot(screenW, screenH) / 2 + s.spawnMargin;
    const baseAngle = Math.random() * Math.PI * 2;

    for (let i = 0; i < group; i++) {
      // Les membres d'un groupe arrivent du même côté, légèrement dispersés.
      const a = baseAngle + (Math.random() - 0.5) * 0.6;
      const r = radius + Math.random() * 60;
      enemies.spawn('chaser', px + Math.cos(a) * r, py + Math.sin(a) * r, hpMult);
    }
  }

  /** Outil de test : fait apparaître `count` ennemis autour du joueur. */
  burst(count: number, enemies: Enemies, px: number, py: number, screenW: number, screenH: number): void {
    const radius = Math.hypot(screenW, screenH) / 2;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius + Math.random() * 200;
      enemies.spawn('chaser', px + Math.cos(a) * r, py + Math.sin(a) * r, 1);
    }
  }
}
