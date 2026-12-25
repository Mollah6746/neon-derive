import { CONFIG, type EnemyKind } from '../config';
import { Rng } from '../core/Rng';
import type { Enemies } from './Enemies';

type Wave = (typeof CONFIG.spawn.waves)[number];

/** Événement notable déclenché par le générateur de vagues. */
export type SpawnEvent = { type: 'swarm' } | { type: 'boss'; name: string } | null;

/**
 * Fait apparaître les ennemis hors écran selon les phases définies dans la configuration.
 * Toutes les décisions passent par des générateurs à graine : avec la même graine, les vagues
 * sont identiques. Chaque type d'événement a son propre flux, pour que l'ordre dans lequel
 * ils tombent d'une image à l'autre ne change pas la suite.
 */
export class Spawner {
  /** Heure (en secondes de jeu) du prochain groupe d'ennemis. */
  private nextGroup = 0;
  private nextSwarm = 0;
  private nextBoss = 0;
  private bossCount = 0;
  private rng = new Rng();
  private swarmRng = new Rng();
  private bossRng = new Rng();

  reset(seed: string): void {
    this.rng = new Rng(Rng.seedFrom(`${seed}:vagues`));
    this.swarmRng = new Rng(Rng.seedFrom(`${seed}:nuees`));
    this.bossRng = new Rng(Rng.seedFrom(`${seed}:boss`));
    this.nextGroup = 0.5;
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

  /**
   * Traite, dans l'ordre chronologique, tous les événements prévus jusqu'à `elapsed`.
   * Chaque événement est daté exactement (pas « à l'image où on s'en aperçoit ») :
   * la suite des vagues ne dépend donc pas du nombre d'images par seconde.
   * Renvoie l'événement notable de cette image (nuée, boss), pour l'annoncer.
   */
  update(elapsed: number, enemies: Enemies, px: number, py: number, spawnRadius: number): SpawnEvent {
    let event: SpawnEvent = null;
    for (;;) {
      const at = Math.min(this.nextBoss, this.nextSwarm, this.nextGroup);
      if (at > elapsed) return event;
      if (at === this.nextBoss) {
        event = this.spawnBoss(enemies, px, py, spawnRadius);
      } else if (at === this.nextSwarm) {
        this.spawnSwarm(at, enemies, px, py, spawnRadius);
        event ??= { type: 'swarm' };
      } else {
        this.spawnGroup(at, enemies, px, py, spawnRadius);
      }
    }
  }

  /** Boss toutes les 3 minutes. */
  private spawnBoss(enemies: Enemies, px: number, py: number, spawnRadius: number): SpawnEvent {
    this.nextBoss += CONFIG.boss.every;
    this.bossCount++;
    const a = this.bossRng.next() * Math.PI * 2;
    const boss = enemies.spawnBoss(
      this.bossCount,
      px + Math.cos(a) * spawnRadius,
      py + Math.sin(a) * spawnRadius,
      Math.pow(CONFIG.boss.hpGrowth, this.bossCount - 1),
    );
    return { type: 'boss', name: boss.brain!.name };
  }

  /** Nuée : un cercle d'essaims qui encercle le joueur. */
  private spawnSwarm(at: number, enemies: Enemies, px: number, py: number, spawnRadius: number): void {
    const ev = CONFIG.spawn.swarmEvent;
    const minutes = at / 60;
    this.nextSwarm += ev.every;
    const count = Math.round(ev.baseCount + ev.countPerMinute * minutes);
    const hpMult = Spawner.hpMultiplier(minutes);
    const offset = this.swarmRng.next() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const a = offset + (i / count) * Math.PI * 2;
      enemies.spawn('swarmer', px + Math.cos(a) * spawnRadius, py + Math.sin(a) * spawnRadius, hpMult);
    }
  }

  /** Groupe d'ennemis normal, selon la phase en cours au moment prévu. */
  private spawnGroup(at: number, enemies: Enemies, px: number, py: number, spawnRadius: number): void {
    const minutes = at / 60;
    const wave = Spawner.waveAt(minutes);
    const hpMult = Spawner.hpMultiplier(minutes);
    this.nextGroup += wave.interval * (enemies.boss ? CONFIG.boss.spawnSlowdown : 1);
    const baseAngle = this.rng.next() * Math.PI * 2;
    for (let i = 0; i < wave.group; i++) {
      // Les membres d'un groupe arrivent du même côté, légèrement dispersés.
      const kind: EnemyKind = this.rng.weighted(wave.weights);
      const a = baseAngle + (this.rng.next() - 0.5) * 0.8;
      const r = spawnRadius + this.rng.next() * 60;
      enemies.spawn(kind, px + Math.cos(a) * r, py + Math.sin(a) * r, hpMult);
    }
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
