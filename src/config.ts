/**
 * Tous les réglages du jeu sont regroupés ici.
 * Vitesses en pixels/seconde, durées en secondes.
 */
export const CONFIG = {
  /** Pas de temps maximal par image (évite les sauts après un onglet en arrière-plan). */
  maxDelta: 1 / 20,

  colors: {
    background: 0x05020f,
    grid: 0x2a1458,
    player: 0x00f6ff,
    bullet: 0xfff36b,
    chaser: 0xff2bd6,
  },

  player: {
    speed: 270,
    /** Réactivité du déplacement (plus haut = plus nerveux). */
    acceleration: 14,
    radius: 14,
    maxHp: 100,
    /** Invulnérabilité après avoir été touché. */
    invulnTime: 0.7,
    /** Intervalle d'émission de la traînée du vaisseau. */
    trailInterval: 0.02,
    /** Force de l'onde de choc qui disperse les ennemis à la destruction du vaisseau. */
    deathShockwave: 1400,
  },

  weapon: {
    /** Tirs par seconde. */
    fireRate: 4,
    bulletSpeed: 820,
    damage: 12,
    /** Distance maximale pour viser un ennemi. */
    range: 560,
    bulletLifetime: 1.1,
    bulletRadius: 5,
    /** Recul infligé à l'ennemi touché. */
    knockback: 140,
  },

  enemies: {
    types: {
      /** Chasseur : fonce droit sur le joueur. */
      chaser: {
        hp: 24,
        speed: 95,
        radius: 15,
        contactDamage: 12,
        score: 10,
      },
    },
    /** Force qui empêche les ennemis de s'empiler (0 à 1). */
    separation: 0.5,
    /** Amortissement du recul. */
    knockbackDamping: 8,
    /** Durée du flash blanc quand un ennemi est touché. */
    hitFlashTime: 0.07,
  },

  spawn: {
    /** Intervalle entre deux apparitions au début. */
    startInterval: 1.1,
    minInterval: 0.12,
    /** L'intervalle est multiplié par ce facteur chaque minute. */
    intervalDecayPerMinute: 0.55,
    /** Taille des groupes : 1 + (minutes × ce facteur). */
    groupGrowthPerMinute: 1,
    /** Bonus de PV des ennemis par minute écoulée (0.15 = +15 %). */
    hpGrowthPerMinute: 0.15,
    maxEnemies: 300,
    /** Distance hors écran à laquelle les ennemis apparaissent. */
    spawnMargin: 80,
    /** Un ennemi plus loin que (rayon d'apparition × ce facteur) est replacé devant le joueur. */
    recycleFactor: 1.7,
  },

  score: {
    perSecond: 1,
  },

  fx: {
    maxParticles: 3000,
    explosionSparks: 22,
    explosionSpeedMin: 120,
    explosionSpeedMax: 460,
    hitSparks: 4,
  },

  /** Objets pré-créés au lancement (object pooling). */
  pools: {
    enemies: 320,
    bullets: 200,
    particles: 1500,
  },

  starfield: {
    layers: [
      { parallax: 0.06, size: 1024, stars: 260, maxRadius: 1.1, nebulas: 5 },
      { parallax: 0.18, size: 768, stars: 120, maxRadius: 1.6, nebulas: 0 },
      { parallax: 0.4, size: 512, stars: 40, maxRadius: 2.2, nebulas: 0 },
    ],
    gridCell: 64,
  },
} as const;

export type EnemyKind = keyof typeof CONFIG.enemies.types;
