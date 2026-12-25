import { CONFIG } from '../config';

export const WEAPON_IDS = ['blaster', 'laser', 'missiles', 'drones', 'shield', 'lightning'] as const;
export const PASSIVE_IDS = ['power', 'overclock', 'thrusters', 'armor', 'magnet', 'repair'] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];
export type PassiveId = (typeof PASSIVE_IDS)[number];
export type UpgradeId = WeaponId | PassiveId;
/** Choix de secours quand tout est au maximum. */
export type FallbackId = 'heal' | 'bonus';
export type OfferId = UpgradeId | FallbackId;

export interface UpgradeInfo {
  name: string;
  kind: 'Arme' | 'Bonus' | 'Soin';
  /** Contenu SVG (viewBox 0 0 24 24, tracé avec currentColor). */
  icon: string;
  /** Description quand on obtient l'amélioration pour la première fois. */
  intro: string;
  color: number;
}

const C = CONFIG.colors;

export const CATALOG: Record<OfferId, UpgradeInfo> = {
  blaster: {
    name: 'Canon',
    kind: 'Arme',
    icon: '<path d="M3 12h9M12 7l8 5-8 5z"/>',
    intro: "Tir automatique vers l'ennemi le plus proche.",
    color: C.bullet,
  },
  laser: {
    name: 'Laser',
    kind: 'Arme',
    icon: '<path d="M2 12h20M2 8h4M2 16h4"/><circle cx="4" cy="12" r="2"/>',
    intro: 'Un rayon qui transperce tous les ennemis alignés.',
    color: C.laser,
  },
  missiles: {
    name: 'Missiles',
    kind: 'Arme',
    icon: '<path d="M4 20l8-8M12 12l3-8 5 5-8 3z"/>',
    intro: 'Missiles à tête chercheuse qui explosent en zone.',
    color: C.missile,
  },
  drones: {
    name: 'Drones',
    kind: 'Arme',
    icon: '<path d="M12 3l7 4v10l-7 4-7-4V7z"/><circle cx="12" cy="12" r="2"/>',
    intro: 'Des drones en orbite percutent les ennemis proches.',
    color: C.drone,
  },
  shield: {
    name: 'Bouclier',
    kind: 'Arme',
    icon: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
    intro: 'Absorbe un coup puis libère une onde de choc. Se recharge.',
    color: C.shield,
  },
  lightning: {
    name: 'Éclair en chaîne',
    kind: 'Arme',
    icon: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    intro: "Un éclair qui rebondit d'ennemi en ennemi.",
    color: C.lightning,
  },
  power: {
    name: 'Puissance',
    kind: 'Bonus',
    icon: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    intro: '',
    color: 0xff6b6b,
  },
  overclock: {
    name: 'Surcadence',
    kind: 'Bonus',
    icon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
    intro: '',
    color: 0xffd36b,
  },
  thrusters: {
    name: 'Propulseurs',
    kind: 'Bonus',
    icon: '<path d="M4 12h12M12 6l6 6-6 6M2 8h5M2 16h5"/>',
    intro: '',
    color: 0x6bd0ff,
  },
  armor: {
    name: 'Blindage',
    kind: 'Bonus',
    icon: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M12 8v8M8 12h8"/>',
    intro: '',
    color: 0xa0a8ff,
  },
  magnet: {
    name: 'Aimant',
    kind: 'Bonus',
    icon: '<path d="M6 4v8a6 6 0 0012 0V4M6 8h4M14 8h4"/>',
    intro: '',
    color: 0x4dffb8,
  },
  repair: {
    name: 'Nanoréparation',
    kind: 'Bonus',
    icon: '<path d="M12 20s-8-5-8-11a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z"/>',
    intro: '',
    color: 0xff7bd0,
  },
  heal: {
    name: "Réparation d'urgence",
    kind: 'Soin',
    icon: '<path d="M12 20s-8-5-8-11a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z"/>',
    intro: `Répare ${CONFIG.fallback.heal} points de coque.`,
    color: 0xff7bd0,
  },
  bonus: {
    name: 'Prime',
    kind: 'Bonus',
    icon: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    intro: `+${CONFIG.fallback.bonusScore} points.`,
    color: C.bullet,
  },
};

/** Libellés des réglages d'arme, pour décrire ce qui change d'un niveau à l'autre. */
const LABELS: Record<string, [label: string, unit: string]> = {
  fireRate: ['Cadence', ' tirs/s'],
  damage: ['Dégâts', ''],
  projectiles: ['Projectiles', ''],
  pierce: ['Perforation', ''],
  cooldown: ['Recharge', ' s'],
  width: ['Largeur', ''],
  beams: ['Rayons', ''],
  count: ['Nombre', ''],
  radius: ["Rayon d'explosion", ''],
  orbitRadius: ['Orbite', ''],
  orbitSpeed: ['Vitesse', ''],
  charges: ['Charges', ''],
  recharge: ['Recharge', ' s'],
  burstDamage: ["Dégâts de l'onde", ''],
  burstRadius: ["Portée de l'onde", ''],
  chains: ['Rebonds', ''],
};

const fmt = (n: number): string => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const pct = (n: number): string => `${Math.round(n * 100)} %`;

/** Texte décrivant ce qu'apporte le passage au niveau `next`. */
export function describe(id: OfferId, next: number): string[] {
  const info = CATALOG[id];
  if (id === 'heal' || id === 'bonus') return [info.intro];
  if (id in CONFIG.weapons) {
    if (next === 1) return [info.intro];
    const cfg = CONFIG.weapons[id as WeaponId] as Record<string, unknown>;
    const lines: string[] = [];
    for (const [key, value] of Object.entries(cfg)) {
      if (!Array.isArray(value) || !LABELS[key]) continue;
      const a = value[next - 2] as number;
      const b = value[next - 1] as number;
      if (a !== b) lines.push(`${LABELS[key][0]} : ${fmt(a)} → ${fmt(b)}${LABELS[key][1]}`);
    }
    return lines.length ? lines : ['Amélioration générale'];
  }
  const p = CONFIG.passives;
  switch (id as PassiveId) {
    case 'power':
      return [`Dégâts +${pct(p.power.damagePerLevel)}`, `Total : +${pct(p.power.damagePerLevel * next)}`];
    case 'overclock':
      return [`Cadence de toutes les armes +${pct(p.overclock.fireRatePerLevel)}`, `Total : +${pct(p.overclock.fireRatePerLevel * next)}`];
    case 'thrusters':
      return [`Vitesse +${pct(p.thrusters.speedPerLevel)}`, `Total : +${pct(p.thrusters.speedPerLevel * next)}`];
    case 'armor':
      return [`Coque max +${p.armor.maxHpPerLevel}`, `Répare ${p.armor.maxHpPerLevel} points`];
    case 'magnet':
      return [`Portée d'attraction de l'XP +${pct(p.magnet.radiusPerLevel)}`, `Total : +${pct(p.magnet.radiusPerLevel * next)}`];
    case 'repair':
      return [`Répare ${fmt(p.repair.regenPerLevel)} point/s`, `Total : ${fmt(p.repair.regenPerLevel * next)} points/s`];
  }
}
