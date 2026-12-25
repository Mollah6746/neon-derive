import { Container } from 'pixi.js';
import { CONFIG, type EnemyKind } from '../config';
import type { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { Beams } from '../systems/Beams';
import type { BossAction } from '../systems/BossBrain';
import { explode } from '../systems/effects';
import { Enemies, type EnemyEvents } from '../systems/Enemies';
import { EnemyShots, type ShotStyle } from '../systems/EnemyShots';
import { Fireworks } from '../systems/Fireworks';
import { Gems } from '../systems/Gems';
import { Particles } from '../systems/Particles';
import { Spawner, type SpawnEvent } from '../systems/Spawner';
import { WEAPON_IDS, type OfferId, type WeaponId } from '../upgrades/catalog';
import { Loadout, type Stats } from '../upgrades/Loadout';
import { Blaster } from '../weapons/Blaster';
import { Drones } from '../weapons/Drones';
import { Laser } from '../weapons/Laser';
import { Lightning } from '../weapons/Lightning';
import { Missiles } from '../weapons/Missiles';
import { Shield } from '../weapons/Shield';
import type { CombatContext, Weapon } from '../weapons/Weapon';
import type { Feedback } from './Feedback';
import type { Input } from './Input';
import { Rng } from './Rng';

export type DeathCause = EnemyKind | 'shot';

/** Données de la partie, pour l'écran de fin et (plus tard) les statistiques. */
export interface RunStats {
  damageBySource: Partial<Record<WeaponId, number>>;
  killsByKind: Partial<Record<EnemyKind, number>>;
  deathCause: DeathCause | null;
  /** Nom du boss responsable de la défaite, le cas échéant. */
  killerBoss: string | null;
  bossesDefeated: number;
  picks: OfferId[];
}

/** Ce que le monde signale au jeu (interface, annonces). */
export interface WorldEvents {
  onPlayerDeath(): void;
  onSpawnEvent(ev: NonNullable<SpawnEvent>): void;
  onBossDefeated(name: string): void;
}

const SHOOTER_SHOT: ShotStyle = {
  speed: CONFIG.enemies.shooter.shotSpeed,
  damage: CONFIG.enemies.shooter.shotDamage,
  color: CONFIG.colors.enemyShot,
  radius: CONFIG.enemies.shooter.shotRadius,
  cause: 'shot',
};

/** XP nécessaire pour passer du niveau `level` au suivant. */
export function xpForLevel(level: number): number {
  const x = CONFIG.xp;
  return Math.round(x.base + x.linear * level + x.power * Math.pow(level, x.exponent));
}

/** La simulation : entités, armes, dégâts, XP. Ne connaît ni l'interface ni les états du jeu. */
export class World implements CombatContext, EnemyEvents {
  readonly view = new Container();
  readonly player: Player;
  readonly enemies = new Enemies();
  readonly shots = new EnemyShots();
  readonly gems = new Gems();
  readonly particles = new Particles();
  /** Ciel du mode Nouvel An, derrière les ennemis. */
  readonly sky = new Particles();
  readonly fireworks: Fireworks;
  /** Mode Nouvel An : purement visuel, ne change rien aux vagues ni aux scores. */
  newYear = false;
  readonly beams = new Beams();
  readonly loadout = new Loadout();
  readonly weapons: Record<WeaponId, Weapon>;
  private readonly shield: Shield;
  private readonly spawner = new Spawner();
  private seed = '';
  /** Nombre de tirages d'améliorations déjà faits dans la partie. */
  private offerCount = 0;

  time = 0;
  kills = 0;
  level = 1;
  xp = 0;
  xpToNext = xpForLevel(1);
  /** Montées de niveau en attente d'un choix d'amélioration. */
  pendingLevelUps = 0;
  run: RunStats = World.emptyRun();
  private killScore = 0;
  private bonusScore = 0;
  private spawnRadius = 800;
  /** Style des tirs du boss en cours (réutilisé pour éviter d'en créer à chaque tir). */
  private bossShot: ShotStyle | null = null;

  constructor(
    private readonly input: Input,
    private readonly events: WorldEvents,
    readonly fx: Feedback,
  ) {
    this.shield = new Shield();
    this.weapons = {
      blaster: new Blaster(),
      laser: new Laser(),
      missiles: new Missiles(),
      drones: new Drones(),
      shield: this.shield,
      lightning: new Lightning(),
    };
    this.fireworks = new Fireworks(this.particles, this.sky, fx);
    const playerLayer = new Container();
    this.player = new Player(playerLayer);
    // Ordre d'affichage, du fond vers le premier plan.
    this.view.addChild(
      this.sky.layer,
      this.gems.layer,
      this.enemies.layer,
      ...WEAPON_IDS.map((id) => this.weapons[id].layer),
      this.shots.layer,
      playerLayer,
      this.beams.view,
      this.particles.layer,
    );
    this.player.sprite.visible = false;
  }

  private static emptyRun(): RunStats {
    return { damageBySource: {}, killsByKind: {}, deathCause: null, killerBoss: null, bossesDefeated: 0, picks: [] };
  }

  get stats(): Stats {
    return this.loadout.stats;
  }

  get score(): number {
    return this.killScore + this.bonusScore + Math.floor(this.time) * CONFIG.score.perSecond;
  }

  /** Nouvelle partie. La graine fixe les vagues et les améliorations proposées. */
  reset(seed: string): void {
    this.seed = seed;
    this.offerCount = 0;
    this.enemies.clear();
    this.shots.clear();
    this.gems.clear();
    this.particles.clear();
    this.sky.clear();
    this.fireworks.clear();
    this.beams.clear();
    for (const id of WEAPON_IDS) this.weapons[id].reset();
    this.spawner.reset(seed);
    this.loadout.reset();
    this.weapons.blaster.level = 1;
    this.player.reset();
    this.time = this.kills = this.killScore = this.bonusScore = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = xpForLevel(1);
    this.pendingLevelUps = 0;
    this.run = World.emptyRun();
  }

  /** Une image de jeu. */
  update(dt: number, screenW: number, screenH: number): void {
    this.spawnRadius = Math.hypot(screenW, screenH) / 2 + CONFIG.spawn.spawnMargin;
    const p = this.player;

    if (p.alive) {
      this.time += dt;
      p.update(dt, this.input, this.particles, this.stats.speedMult);
      p.heal(this.stats.regen * dt);
      const ev = this.spawner.update(this.time, this.enemies, p.x, p.y, this.spawnRadius);
      if (ev) this.onSpawnEvent(ev);
    }

    this.enemies.update(dt, p.alive ? p : null, this.spawnRadius, this);
    this.enemies.flush();
    this.enemies.rebuildGrid();
    for (const id of WEAPON_IDS) {
      const w = this.weapons[id];
      if (w.level > 0) w.update(dt, this);
    }
    this.enemies.flush();
    this.shots.update(dt, p.alive ? p : null, (s) => this.hurtPlayer(s.damage, s.cause, s.bossName));
    this.gems.update(dt, p, this.stats.magnetRadius, (v) => this.collectXp(v));
    this.beams.update(dt);
    this.updateDecor(dt, screenW, screenH);
  }

  /** Effets purement visuels ; tourne aussi derrière l'écran titre. */
  updateDecor(dt: number, screenW: number, screenH: number, menu = false): void {
    this.fireworks.update(dt, this.player.x, this.player.y, screenW, screenH, this.newYear, menu);
    this.sky.update(dt);
    this.particles.update(dt);
  }

  private onSpawnEvent(ev: NonNullable<SpawnEvent>): void {
    if (ev.type === 'boss') {
      this.fx.sfx('alarm');
      this.fx.shake(CONFIG.juice.bossSpawn.shake);
    } else {
      this.fx.sfx('swarm');
    }
    this.events.onSpawnEvent(ev);
  }

  // ---------- Événements des ennemis ----------

  onContact = (e: Enemy): void => {
    this.hurtPlayer(e.contactDamage, e.kind, e.brain?.name);
  };

  onShoot = (e: Enemy, angle: number): void => {
    this.shots.fire(e.x + Math.cos(angle) * e.radius, e.y + Math.sin(angle) * e.radius, angle, SHOOTER_SHOT);
  };

  onBossShot = (e: Enemy, angle: number, speed: number): void => {
    const r = e.radius * 0.8;
    const name = e.brain?.name;
    let style = this.bossShot;
    if (!style || style.bossName !== name || style.speed !== speed) {
      style = { speed, damage: CONFIG.boss.shotDamage, color: CONFIG.colors.bossShot, radius: 8, cause: 'boss', bossName: name };
      this.bossShot = style;
    }
    this.shots.fire(e.x + Math.cos(angle) * r, e.y + Math.sin(angle) * r, angle, style);
    this.fx.sfx('bossShot');
  };

  onBossAction = (e: Enemy, action: BossAction, angle: number): void => {
    switch (action) {
      case 'telegraph': {
        // Ligne d'avertissement dans l'axe de la charge.
        const len = CONFIG.boss.dash.speed * CONFIG.boss.dash.duration + e.radius;
        this.beams.line(e.x, e.y, e.x + Math.cos(angle) * len, e.y + Math.sin(angle) * len, CONFIG.colors.boss, 3, CONFIG.boss.dash.telegraph);
        this.fx.sfx('alarm');
        break;
      }
      case 'dash':
        this.fx.sfx('dash');
        this.fx.shake(CONFIG.juice.bossDash.shake);
        explode(this.particles, e.x, e.y, CONFIG.colors.boss, 1.2);
        break;
      case 'summon': {
        const brain = e.brain!;
        const n = CONFIG.boss.summon.count + CONFIG.boss.summon.countPerBoss * (brain.index - 1);
        const hpMult = Spawner.hpMultiplier(this.time / 60);
        for (let i = 0; i < n; i++) {
          const a = angle + (i / n) * Math.PI * 2;
          this.enemies.spawn('swarmer', e.x + Math.cos(a) * (e.radius + 30), e.y + Math.sin(a) * (e.radius + 30), hpMult);
        }
        explode(this.particles, e.x, e.y, CONFIG.colors.swarmer, 1.5);
        this.fx.sfx('swarm');
        break;
      }
      case 'ring':
      case 'spiral':
        break;
    }
  };

  // ---------- Combat ----------

  damageEnemy(e: Enemy, amount: number, source: WeaponId, angle?: number, knockback = 0): void {
    if (!e.alive) return;
    const dmg = amount * this.stats.damageMult;
    this.run.damageBySource[source] = (this.run.damageBySource[source] ?? 0) + Math.min(dmg, e.hp);
    e.hp -= dmg;
    e.hitFlash();
    this.fx.sfx('hit');
    if (angle !== undefined && knockback > 0) {
      e.kx += Math.cos(angle) * knockback * e.knockbackTaken;
      e.ky += Math.sin(angle) * knockback * e.knockbackTaken;
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    this.kills++;
    this.killScore += e.score;
    this.run.killsByKind[e.kind] = (this.run.killsByKind[e.kind] ?? 0) + 1;
    if (e.kind === 'boss') {
      this.killBoss(e);
    } else if (this.newYear) {
      // Mode Nouvel An : chaque ennemi éclate en feu d'artifice.
      this.fireworks.enemy(e.x, e.y, e.radius);
      if (e.kind === 'tank') {
        this.fx.shake(CONFIG.juice.tankKill.shake);
        this.fx.freeze(CONFIG.juice.tankKill.freeze);
      }
    } else if (e.kind === 'tank') {
      explode(this.particles, e.x, e.y, e.color, e.radius / 15);
      this.fx.sfx('boom');
      this.fx.shake(CONFIG.juice.tankKill.shake);
      this.fx.freeze(CONFIG.juice.tankKill.freeze);
    } else {
      explode(this.particles, e.x, e.y, e.color, e.radius / 15);
      this.fx.sfx('pop');
    }
    if (e.xp > 0) this.gems.drop(e.x, e.y, e.xp);
    this.enemies.remove(e);
  }

  private killBoss(e: Enemy): void {
    const j = CONFIG.juice.bossDeath;
    // Plusieurs explosions en cascade autour du boss.
    explode(this.particles, e.x, e.y, 0xffffff, 3);
    explode(this.particles, e.x, e.y, e.color, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      explode(this.particles, e.x + Math.cos(a) * e.radius, e.y + Math.sin(a) * e.radius, i % 2 ? e.color : CONFIG.colors.bossShot, 1.4);
    }
    // Une pluie de gemmes, aspirées d'office.
    const gems = 12;
    for (let i = 0; i < gems; i++) this.gems.drop(e.x, e.y, CONFIG.boss.xp / gems);
    this.gems.magnetizeAll();
    if (this.newYear) this.fireworks.finale(e.x, e.y);
    this.enemies.shockwave(e.x, e.y, 900);
    this.shots.clear();
    this.run.bossesDefeated++;
    this.fx.sfx('bossDeath');
    this.fx.shake(j.shake);
    this.fx.freeze(j.freeze);
    this.fx.slowmo(j.slowScale, j.slowDuration);
    this.fx.flash(0xffffff, j.flash);
    this.events.onBossDefeated(e.brain?.name ?? 'Boss');
  }

  private hurtPlayer(amount: number, cause: DeathCause, bossName?: string): void {
    const p = this.player;
    if (!p.alive || p.invuln > 0) return;

    if (this.shield.absorb(this)) {
      // Court répit pour qu'un même contact ne vide pas toutes les charges.
      p.invuln = CONFIG.player.invulnTime * 0.6;
      this.fx.sfx('shield');
      this.fx.shake(CONFIG.juice.shieldHit.shake);
      this.fx.freeze(CONFIG.juice.shieldHit.freeze);
      return;
    }

    const result = p.damage(amount);
    if (result === 'dead') {
      const j = CONFIG.juice.playerDeath;
      this.run.deathCause = cause;
      this.run.killerBoss = cause === 'boss' ? (bossName ?? this.enemies.boss?.brain?.name ?? null) : null;
      explode(this.particles, p.x, p.y, CONFIG.colors.player, 3);
      explode(this.particles, p.x, p.y, 0xffffff, 1.5);
      this.enemies.shockwave(p.x, p.y, CONFIG.player.deathShockwave);
      this.fx.sfx('death');
      this.fx.shake(j.shake);
      this.fx.flash(CONFIG.colors.hurt, j.flash);
      this.fx.slowmo(j.slowScale, j.slowDuration);
      this.events.onPlayerDeath();
    } else if (result === 'hit') {
      const j = CONFIG.juice.playerHit;
      explode(this.particles, p.x, p.y, CONFIG.colors.player, 0.4);
      this.enemies.shockwave(p.x, p.y, 350, 140);
      this.fx.sfx('hurt');
      this.fx.shake(j.shake);
      this.fx.freeze(j.freeze);
      this.fx.flash(CONFIG.colors.hurt, j.flash);
    }
  }

  // ---------- Expérience et améliorations ----------

  private collectXp(value: number): void {
    this.fx.sfx('pickup');
    this.xp += value;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = xpForLevel(this.level);
      this.pendingLevelUps++;
    }
  }

  /** Les choix proposés pour la prochaine montée de niveau (n-ième tirage de la graine). */
  offers(): OfferId[] {
    return this.loadout.offers(new Rng(Rng.seedFrom(`${this.seed}:amelioration:${this.offerCount++}`)));
  }

  applyOffer(id: OfferId): void {
    const p = this.player;
    this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);
    this.run.picks.push(id);
    if (id === 'heal') {
      p.heal(CONFIG.fallback.heal);
    } else if (id === 'bonus') {
      this.bonusScore += CONFIG.fallback.bonusScore;
    } else {
      this.loadout.add(id);
      if (id in this.weapons) {
        const w = this.weapons[id as WeaponId];
        w.level = this.loadout.level(id);
        if (w === this.shield) this.shield.onLevelUp();
      }
      if (id === 'armor') {
        p.maxHp = CONFIG.player.maxHp + this.stats.maxHpBonus;
        p.heal(CONFIG.passives.armor.maxHpPerLevel);
      }
    }
    // Petit souffle pour laisser respirer le joueur à la reprise.
    explode(this.particles, p.x, p.y, CONFIG.colors.player, 0.8);
    this.enemies.shockwave(p.x, p.y, 500, 220);
  }

  // ---------- Outils de test ----------

  /** Donne juste assez d'XP pour monter d'un niveau. */
  debugLevelUp(): void {
    this.collectXp(this.xpToNext - this.xp);
  }

  /** Fait apparaître des ennemis variés. */
  debugBurst(count: number): void {
    this.spawner.burst(count, this.enemies, this.player.x, this.player.y, this.spawnRadius);
  }

  /** Fait venir le prochain boss immédiatement. */
  debugBoss(): void {
    this.spawner.summonBossNow(this.time);
  }
}
