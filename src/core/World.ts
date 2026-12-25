import { Container } from 'pixi.js';
import { CONFIG, type EnemyKind } from '../config';
import type { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { Beams } from '../systems/Beams';
import { explode } from '../systems/effects';
import { Enemies, type EnemyEvents } from '../systems/Enemies';
import { EnemyShots } from '../systems/EnemyShots';
import { Gems } from '../systems/Gems';
import { Particles } from '../systems/Particles';
import { Spawner } from '../systems/Spawner';
import { WEAPON_IDS, type OfferId, type WeaponId } from '../upgrades/catalog';
import { Loadout, type Stats } from '../upgrades/Loadout';
import { Blaster } from '../weapons/Blaster';
import { Drones } from '../weapons/Drones';
import { Laser } from '../weapons/Laser';
import { Lightning } from '../weapons/Lightning';
import { Missiles } from '../weapons/Missiles';
import { Shield } from '../weapons/Shield';
import type { CombatContext, Weapon } from '../weapons/Weapon';
import type { Input } from './Input';
import { Rng } from './Rng';

export type DeathCause = EnemyKind | 'shot';

/** Données de la partie, pour l'écran de fin et (plus tard) les statistiques. */
export interface RunStats {
  damageBySource: Partial<Record<WeaponId, number>>;
  killsByKind: Partial<Record<EnemyKind, number>>;
  deathCause: DeathCause | null;
  picks: OfferId[];
}

/** Ce que le monde signale au jeu (interface, annonces, sons). */
export interface WorldEvents {
  onPlayerDeath(): void;
  onLevelUp(): void;
  onSwarm(): void;
}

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
  readonly beams = new Beams();
  readonly loadout = new Loadout();
  readonly weapons: Record<WeaponId, Weapon>;
  private readonly shield: Shield;
  private readonly spawner: Spawner;
  private upgradeRng = new Rng();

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

  constructor(
    private readonly input: Input,
    private readonly events: WorldEvents,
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
    this.spawner = new Spawner(new Rng());
    const playerLayer = new Container();
    this.player = new Player(playerLayer);
    // Ordre d'affichage, du fond vers le premier plan.
    this.view.addChild(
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
    return { damageBySource: {}, killsByKind: {}, deathCause: null, picks: [] };
  }

  get stats(): Stats {
    return this.loadout.stats;
  }

  get score(): number {
    return this.killScore + this.bonusScore + Math.floor(this.time) * CONFIG.score.perSecond;
  }

  /** Nouvelle partie. La graine fixe les vagues et les améliorations proposées. */
  reset(seed: number): void {
    this.enemies.clear();
    this.shots.clear();
    this.gems.clear();
    this.particles.clear();
    this.beams.clear();
    for (const id of WEAPON_IDS) this.weapons[id].reset();
    this.spawner.reset(new Rng(Rng.seedFrom(`${seed}:vagues`)));
    this.upgradeRng = new Rng(Rng.seedFrom(`${seed}:ameliorations`));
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
      if (this.spawner.update(dt, this.time, this.enemies, p.x, p.y, this.spawnRadius)) this.events.onSwarm();
    }

    this.enemies.update(dt, p.alive ? p : null, this.spawnRadius, this);
    this.enemies.flush();
    this.enemies.rebuildGrid();
    for (const id of WEAPON_IDS) {
      const w = this.weapons[id];
      if (w.level > 0) w.update(dt, this);
    }
    this.enemies.flush();
    this.shots.update(dt, p.alive ? p : null, () => this.hurtPlayer(CONFIG.enemies.shooter.shotDamage, 'shot'));
    this.gems.update(dt, p, this.stats.magnetRadius, (v) => this.collectXp(v));
    this.beams.update(dt);
    this.particles.update(dt);
  }

  // ---------- Événements des ennemis ----------

  onContact = (e: Enemy): void => {
    this.hurtPlayer(e.contactDamage, e.kind);
  };

  onShoot = (e: Enemy, angle: number): void => {
    this.shots.fire(e.x + Math.cos(angle) * e.radius, e.y + Math.sin(angle) * e.radius, angle);
  };

  // ---------- Combat ----------

  damageEnemy(e: Enemy, amount: number, source: WeaponId, angle?: number, knockback = 0): void {
    if (!e.alive) return;
    const dmg = amount * this.stats.damageMult;
    this.run.damageBySource[source] = (this.run.damageBySource[source] ?? 0) + Math.min(dmg, e.hp);
    e.hp -= dmg;
    e.flash = CONFIG.enemies.hitFlashTime;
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
    explode(this.particles, e.x, e.y, e.color, e.radius / 15);
    this.gems.drop(e.x, e.y, e.xp);
    this.enemies.remove(e);
  }

  private hurtPlayer(amount: number, cause: DeathCause): void {
    const p = this.player;
    if (!p.alive || p.invuln > 0) return;

    if (this.shield.absorb(this)) {
      // Court répit pour qu'un même contact ne vide pas toutes les charges.
      p.invuln = CONFIG.player.invulnTime * 0.6;
      return;
    }

    const result = p.damage(amount);
    if (result === 'dead') {
      this.run.deathCause = cause;
      explode(this.particles, p.x, p.y, CONFIG.colors.player, 3);
      explode(this.particles, p.x, p.y, 0xffffff, 1.5);
      this.enemies.shockwave(p.x, p.y, CONFIG.player.deathShockwave);
      this.events.onPlayerDeath();
    } else if (result === 'hit') {
      explode(this.particles, p.x, p.y, CONFIG.colors.player, 0.4);
      this.enemies.shockwave(p.x, p.y, 350, 140);
    }
  }

  // ---------- Expérience et améliorations ----------

  private collectXp(value: number): void {
    this.xp += value;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = xpForLevel(this.level);
      this.pendingLevelUps++;
    }
    if (this.pendingLevelUps > 0) this.events.onLevelUp();
  }

  /** Les choix proposés pour la prochaine montée de niveau. */
  offers(): OfferId[] {
    return this.loadout.offers(this.upgradeRng);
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

  /** Outil de test : donne juste assez d'XP pour monter d'un niveau. */
  debugLevelUp(): void {
    this.collectXp(this.xpToNext - this.xp);
  }

  /** Outil de test : fait apparaître des ennemis variés. */
  debugBurst(count: number): void {
    this.spawner.burst(count, this.enemies, this.player.x, this.player.y, this.spawnRadius);
  }
}
