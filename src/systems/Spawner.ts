import { CONFIG, type EnemyKind } from '../config';
import type { Rng } from '../core/Rng';
import type { Enemies } from './Enemies';

type Wave = (typeof CONFIG.spawn.waves)[number];

/** Événement notable déclenché par le générateur de vagues. */
export type SpawnEvent = { type: 'swarm' } | { type: 'boss'; name: string } | null;

/**
 * Fait apparaître les ennemis hors écran selon les phases définies dans la configuration.
 * Toutes les décisions passent par `rng` : avec la même graine, les vagues sont identiques.
 */
export class Spawner {
  private timer = 0;
  private nextSwarm = 0;
  private nextBoss = 0;
  private bossCount = 0;

  constructor(private rng: Rng) {}

  reset(rng: Rng): void {
    this.rng = rng;
    this.timer = 0.5;
    this.nextSwarm = CONFIG.spawn.swarmEvent.firstAt;
    this.nextBoss = CONFIG.boss.firstAt;
    this.bossCount = 0;
  }

  /** Phase en cours à `minutes` minutes de jeu. */
  static waveAt(minutes: number): Wave {
    const waves = CONFIG.spawn.waves;
    let current: Wave = waves[0];
    for (const w of waves) if (minutes >= w.from) current = w;
    return current;
  }

  static hpMultiplier(minutes: number): number {
    const s = CONFIG.spawn;
    return 1 + s.hpLinear * minutes + s.hpQuadratic * minutes * minutes;
  }

  /** Renvoie l'événement notable de cette image (nuée, boss), pour l'annoncer. */
  update(dt: number, elapsed: number, enemies: Enemies, px: number, py: number, spawnRadius: number): SpawnEvent {
    const minutes = elapsed / 60;
    const hpMult = Spawner.hpMultiplier(minutes);
    let event: SpawnEvent = null;

    // Boss toutes les 3 minutes.
    if (elapsed >= this.nextBoss) {
      this.nextBoss += CONFIG.boss.every;
      this.bossCount++;
      const a = this.rng.next() * Math.PI * 2;
      const boss = enemies.spawnBoss(
        this.bossCount,
        px + Math.cos(a) * spawnRadius,
        py + Math.sin(a) * spawnRadius,
        Math.pow(CONFIG.boss.hpGrowth, this.bossCount - 1),
      );
      event = { type: 'boss', name: boss.brain!.name };
    }

    // Nuée : un cercle d'essaims qui encercle le joueur.
    if (elapsed >= this.nextSwarm) {
      const ev = CONFIG.spawn.swarmEvent;
      this.nextSwarm += ev.every;
      const count = Math.round(ev.baseCount + ev.countPerMinute * minutes);
      const offset = this.rng.next() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = offset + (i / count) * Math.PI * 2;
        enemies.spawn('swarmer', px + Math.cos(a) * spawnRadius, py + Math.sin(a) * spawnRadius, hpMult);
      }
      event ??= { type: 'swarm' };
    }

    this.timer -= dt;
    if (this.timer > 0) return event;

    const wave = Spawner.waveAt(minutes);
    this.timer = wave.interval * (enemies.boss ? CONFIG.boss.spawnSlowdown : 1);
    const baseAngle = this.rng.next() * Math.PI * 2;
    for (let i = 0; i < wave.group; i++) {
      // Les membres d'un groupe arrivent du même côté, légèrement dispersés.
      const kind: EnemyKind = this.rng.weighted(wave.weights);
      const a = baseAngle + (this.rng.next() - 0.5) * 0.8;
      const r = spawnRadius + this.rng.next() * 60;
      enemies.spawn(kind, px + Math.cos(a) * r, py + Math.sin(a) * r, hpMult);
    }
    return event;
  }

  /** Outil de test : avance l'horloge du prochain boss pour qu'il arrive tout de suite. */
  summonBossNow(elapsed: number): void {
    this.nextBoss = elapsed;
  }

  /** Outil de test : fait apparaître `count` ennemis de types variés autour du joueur. */
  burst(count: number, enemies: Enemies, px: number, py: number, spawnRadius: number): void {
    const kinds: EnemyKind[] = ['chaser', 'chaser', 'swarmer', 'swarmer', 'tank', 'shooter'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = spawnRadius + Math.random() * 200;
      enemies.spawn(kinds[i % kinds.length], px + Math.cos(a) * r, py + Math.sin(a) * r, 1);
    }
  }
}
