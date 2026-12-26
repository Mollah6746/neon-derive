/**
 * Tous les réglages du jeu sont regroupés ici.
 * Vitesses en pixels/seconde, durées en secondes.
 * Pour les armes, chaque tableau donne la valeur aux niveaux 1 → 5.
 */
export const CONFIG = {
  /** Pas de temps maximal par image (évite les sauts après un onglet en arrière-plan). */
  maxDelta: 1 / 20,

  colors: {
    background: 0x05020f,
    grid: 0x2a1458,
    player: 0x00f6ff,
    bullet: 0xfff36b,
    laser: 0xff3b6b,
    missile: 0xff9d2b,
    drone: 0x6bffea,
    shield: 0x4da6ff,
    lightning: 0xc9a6ff,
    enemyShot: 0xff4040,
    // ennemis
    chaser: 0xff2bd6,
    swarmer: 0xffb020,
    tank: 0x9d5bff,
    shooter: 0x3dff8a,
    boss: 0xff4d2e,
    bossShot: 0xff7a1a,
    hurt: 0xff2040,
    // gemmes d'XP par valeur
    gemSmall: 0x4dffb8,
    gemMedium: 0x4dc4ff,
    gemLarge: 0xffe14d,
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
    /** Rayon d'attraction des gemmes d'XP. */
    magnetRadius: 110,
  },

  xp: {
    /** XP pour passer du niveau n au niveau n+1 : base + linear × n + power × n^exponent. */
    base: 1,
    linear: 3,
    power: 0.6,
    exponent: 1.7,
    /** Vitesse des gemmes attirées. */
    gemSpeed: 520,
    /** Au-delà de ce nombre de gemmes au sol, l'XP est ajoutée à une gemme existante. */
    maxGems: 400,
    /** Seuils de valeur pour les gemmes moyennes et grosses. */
    mediumValue: 5,
    largeValue: 20,
  },

  weapons: {
    /** Canon de départ : tir automatique vers l'ennemi le plus proche. */
    blaster: {
      fireRate: [4, 4.6, 4.6, 5.2, 5.8],
      damage: [12, 14, 15, 17, 20],
      projectiles: [1, 1, 2, 2, 3],
      /** Nombre d'ennemis traversés. */
      pierce: [0, 0, 0, 1, 1],
      spread: 0.16,
      bulletSpeed: 820,
      range: 560,
      bulletLifetime: 1.1,
      bulletRadius: 5,
      knockback: 140,
    },
    /** Rayon qui transperce tout sur sa trajectoire. */
    laser: {
      cooldown: [2.4, 2.1, 1.8, 1.6, 1.3],
      damage: [30, 40, 50, 62, 80],
      width: [7, 8, 10, 11, 14],
      beams: [1, 1, 2, 2, 3],
      length: 620,
      duration: 0.28,
      knockback: 90,
    },
    /** Missiles à tête chercheuse qui explosent en zone. */
    missiles: {
      cooldown: [2.2, 2.0, 1.8, 1.6, 1.3],
      count: [1, 2, 2, 3, 4],
      damage: [26, 30, 38, 45, 55],
      radius: [60, 66, 75, 85, 100],
      speed: 420,
      turnRate: 6,
      lifetime: 2.5,
    },
    /** Drones en orbite qui percutent les ennemis. */
    drones: {
      count: [1, 2, 2, 3, 4],
      damage: [8, 10, 13, 16, 20],
      orbitRadius: [70, 76, 82, 88, 96],
      orbitSpeed: [2.4, 2.6, 2.9, 3.1, 3.4],
      radius: 9,
      /** Délai entre deux coups d'un drone sur un même ennemi. */
      hitInterval: 0.3,
      knockback: 180,
    },
    /** Bouclier qui absorbe des coups puis explose en onde de choc. */
    shield: {
      charges: [1, 1, 2, 2, 3],
      recharge: [10, 8, 7, 6, 5],
      burstDamage: [25, 35, 45, 60, 80],
      burstRadius: [130, 145, 160, 175, 200],
      burstKnockback: 520,
    },
    /** Éclair qui rebondit d'ennemi en ennemi. */
    lightning: {
      cooldown: [1.9, 1.7, 1.5, 1.3, 1.0],
      damage: [18, 22, 27, 33, 42],
      chains: [2, 3, 4, 5, 7],
      range: 460,
      chainRange: 190,
    },
  },

  /** Bonus passifs, par niveau. */
  passives: {
    power: { damagePerLevel: 0.12 },
    overclock: { fireRatePerLevel: 0.1 },
    thrusters: { speedPerLevel: 0.08 },
    armor: { maxHpPerLevel: 20 },
    magnet: { radiusPerLevel: 0.35 },
    repair: { regenPerLevel: 0.4 },
  },

  /** Choix proposés quand toutes les améliorations sont au maximum. */
  fallback: {
    heal: 30,
    bonusScore: 250,
  },

  maxUpgradeLevel: 5,
  upgradeChoices: 3,

  enemies: {
    types: {
      /** Chasseur : fonce droit sur le joueur. */
      chaser: { hp: 24, speed: 95, radius: 15, contactDamage: 12, score: 10, xp: 1, knockbackTaken: 1 },
      /** Essaim : petit, rapide, ondule en groupe. */
      swarmer: { hp: 10, speed: 150, radius: 10, contactDamage: 7, score: 5, xp: 1, knockbackTaken: 1.3 },
      /** Cuirassé : lent, énorme, encaisse beaucoup. */
      tank: { hp: 160, speed: 55, radius: 26, contactDamage: 25, score: 40, xp: 6, knockbackTaken: 0.2 },
      /** Tireur : garde ses distances et tire. */
      shooter: { hp: 36, speed: 110, radius: 14, contactDamage: 10, score: 20, xp: 3, knockbackTaken: 0.8 },
      /** Boss : PV multipliés par boss.hpGrowth à chaque nouveau boss. */
      boss: { hp: 1800, speed: 62, radius: 54, contactDamage: 30, score: 1000, xp: 0, knockbackTaken: 0.03 },
    },
    swarmer: { weaveAmplitude: 0.9, weaveFrequency: 4 },
    shooter: {
      preferredDistance: 330,
      fireInterval: 2.4,
      shotSpeed: 230,
      shotDamage: 10,
      shotRadius: 7,
      shotLifetime: 4,
    },
    /** Force qui empêche les ennemis de s'empiler (0 à 1). */
    separation: 0.5,
    /** Amortissement du recul. */
    knockbackDamping: 8,
    /** Durée du flash blanc quand un ennemi est touché. */
    hitFlashTime: 0.07,
  },

  boss: {
    /** Premier boss, puis un boss toutes les `every` secondes. */
    firstAt: 180,
    every: 180,
    names: ['Sentinelle', 'Hydre', 'Colosse', 'Souverain', 'Néant'],
    hpGrowth: 1.9,
    /** Pendant un boss, l'intervalle entre deux groupes d'ennemis est multiplié par ce facteur. */
    spawnSlowdown: 2.5,
    /** XP lâchée à sa mort (répartie en plusieurs gemmes). */
    xp: 90,
    /** Pause entre deux attaques (raccourcie quand il passe sous 50 % de PV). */
    pauseBetween: 1.8,
    enragedPause: 1.0,
    ring: { shots: 18, shotsPerBoss: 4, speed: 200 },
    spiral: { duration: 2.4, rate: 12, turnSpeed: 3.2, speed: 230, arms: 2 },
    dash: { telegraph: 0.9, speed: 640, duration: 0.75 },
    summon: { count: 8, countPerBoss: 4 },
    shotDamage: 12,
  },

  /** Sensations : tremblement, micro-pauses, ralentis, flashs. */
  juice: {
    maxShake: 22,
    shakeDecay: 1.7,
    /** Facteur appliqué quand « Réduire les tremblements » est activé. */
    reducedShake: 0.2,
    /** Facteur appliqué aux flashs quand « Réduire les flashs » est activé. */
    reducedFlash: 0.15,
    playerHit: { shake: 0.45, freeze: 0.08, flash: 0.28 },
    shieldHit: { shake: 0.3, freeze: 0.05 },
    tankKill: { shake: 0.15, freeze: 0.03 },
    missileBlast: { shake: 0.06 },
    bossSpawn: { shake: 0.5 },
    bossDash: { shake: 0.35 },
    bossDeath: { shake: 1, freeze: 0.12, flash: 0.7, slowScale: 0.2, slowDuration: 1.8 },
    playerDeath: { shake: 0.9, flash: 0.5, slowScale: 0.3, slowDuration: 1.2 },
  },

  /** Mode Nouvel An : les ennemis explosent en feux d'artifice. */
  newYear: {
    palette: [0xffd34d, 0xff4d4d, 0x4dff88, 0x4db8ff, 0xff66e0, 0xffffff, 0xb07bff],
    /** Étincelles d'un bouquet (× taille de l'ennemi). */
    burstSparks: 34,
    gravity: 140,
    /** Fusées décoratives tirées au loin : délai entre deux (secondes). */
    ambientEvery: [0.6, 1.6],
    ambientAlpha: 0.75,
    /** Bouquet final à la mort du boss. */
    finale: { bursts: 14, duration: 2.6 },
    /** Activé automatiquement entre ces dates (mois de 1 à 12, jour). */
    autoFrom: { month: 12, day: 31 },
    autoTo: { month: 1, day: 1 },
  },

  audio: {
    master: 0.7,
    sfx: 0.8,
    music: 0.35,
    bpm: 112,
  },

  spawn: {
    /**
     * Phases de la partie, selon le temps écoulé (minutes).
     * interval = délai entre deux groupes, group = taille d'un groupe, weights = proportions des types.
     */
    waves: [
      { from: 0, interval: 1.1, group: 1, weights: { chaser: 1, swarmer: 0, tank: 0, shooter: 0 } },
      { from: 0.5, interval: 0.95, group: 2, weights: { chaser: 3, swarmer: 2, tank: 0, shooter: 0 } },
      { from: 1.5, interval: 0.85, group: 2, weights: { chaser: 3, swarmer: 3, tank: 0, shooter: 1 } },
      { from: 2.5, interval: 0.75, group: 3, weights: { chaser: 3, swarmer: 3, tank: 1, shooter: 1 } },
      { from: 4, interval: 0.6, group: 3, weights: { chaser: 3, swarmer: 4, tank: 1, shooter: 2 } },
      { from: 6, interval: 0.5, group: 4, weights: { chaser: 3, swarmer: 4, tank: 2, shooter: 2 } },
      { from: 8, interval: 0.42, group: 5, weights: { chaser: 3, swarmer: 5, tank: 2, shooter: 3 } },
      { from: 10, interval: 0.34, group: 6, weights: { chaser: 3, swarmer: 5, tank: 3, shooter: 3 } },
      { from: 12, interval: 0.26, group: 7, weights: { chaser: 3, swarmer: 6, tank: 3, shooter: 4 } },
      { from: 14, interval: 0.18, group: 8, weights: { chaser: 3, swarmer: 6, tank: 4, shooter: 4 } },
    ],
    /** PV des ennemis × (1 + hpLinear × min + hpQuadratic × min²). */
    hpLinear: 0.12,
    hpQuadratic: 0.012,
    /** Nuée : un cercle d'ennemis « essaim » encercle le joueur à intervalles réguliers. */
    swarmEvent: { firstAt: 75, every: 55, baseCount: 14, countPerMinute: 4 },
    maxEnemies: 300,
    /** Distance hors écran à laquelle les ennemis apparaissent. */
    spawnMargin: 80,
    /** Un ennemi plus loin que (rayon d'apparition × ce facteur) est replacé devant le joueur. */
    recycleFactor: 1.7,
  },

  score: {
    perSecond: 1,
  },

  /** Téléphones et tablettes (aucun effet sur ordinateur). */
  touch: {
    /** Rayon du joystick virtuel (px) : au-delà, la base suit le doigt. */
    joystickRadius: 60,
    /** Zone morte au centre du joystick (fraction du rayon). */
    deadZone: 0.12,
    /** Ignore les touches sur les cartes d'amélioration juste après leur apparition (s). */
    cardGuard: 0.4,
    /**
     * Petits écrans : la caméra recule pour montrer autant de terrain qu'un écran
     * dont le petit côté mesure `referenceShortSide` px, sans descendre sous `minZoom`.
     */
    referenceShortSide: 620,
    minZoom: 0.6,
    /** Qualité automatique : en dessous de `minFps` en moyenne, on allège les effets. */
    minFps: 48,
    /** Paliers de qualité : part des particules gardées. Le dernier palier baisse aussi la résolution. */
    qualitySteps: [1, 0.6, 0.35],
    /** Durée de mesure avant chaque décision (s). */
    sampleSeconds: 2.5,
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
    enemyShots: 250,
    missiles: 40,
    gems: 300,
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
export const ENEMY_KINDS = Object.keys(CONFIG.enemies.types) as EnemyKind[];

/** Valeur d'un réglage d'arme au niveau donné (1 à 5). */
export function atLevel<T>(values: readonly T[], level: number): T {
  return values[Math.min(values.length, Math.max(1, level)) - 1];
}
