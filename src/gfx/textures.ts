import { CanvasSource, Texture } from 'pixi.js';
import { CONFIG, ENEMY_KINDS, type EnemyKind } from '../config';

/**
 * Textures dessinées une fois au lancement dans des <canvas> :
 * la lueur néon est « cuite » dans l'image, ce qui évite des filtres coûteux
 * et permet d'afficher des centaines d'objets à 60 FPS.
 */

const RES = 2; // dessinées en double résolution pour rester nettes

export function css(color: number, alpha = 1): string {
  return `rgba(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255},${alpha})`;
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * RES);
  canvas.height = Math.ceil(h * RES);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(RES, RES);
  draw(ctx);
  return new Texture({ source: new CanvasSource({ resource: canvas, resolution: RES }) });
}

/** Trait néon : halo coloré + cœur blanc. Le flou d'ombre n'est pas mis à l'échelle par ctx.scale, d'où le × RES. */
function neonStroke(ctx: CanvasRenderingContext2D, path: Path2D, color: number, width: number, blur: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = css(color);
  ctx.shadowBlur = blur * RES;
  ctx.strokeStyle = css(color);
  ctx.lineWidth = width;
  ctx.stroke(path);
  ctx.stroke(path);
  ctx.shadowBlur = blur * 0.3 * RES;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = width * 0.45;
  ctx.stroke(path);
  ctx.restore();
}

function polygon(points: [number, number][]): Path2D {
  const p = new Path2D();
  points.forEach(([x, y], i) => (i === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  p.closePath();
  return p;
}

const PAD = 18; // marge autour des formes pour laisser la place au halo

function shipTexture(): Texture {
  const r = CONFIG.player.radius;
  const size = 2 * (r + PAD);
  return canvasTexture(size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    const hull = polygon([
      [r * 1.1, 0],
      [-r * 0.85, r * 0.8],
      [-r * 0.4, 0],
      [-r * 0.85, -r * 0.8],
    ]);
    ctx.fillStyle = css(CONFIG.colors.player, 0.18);
    ctx.fill(hull);
    neonStroke(ctx, hull, CONFIG.colors.player, 3, 12);
  });
}

function regular(sides: number, r: number, rot = 0): Path2D {
  const pts: [number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return polygon(pts);
}

function circle(r: number): Path2D {
  const p = new Path2D();
  p.arc(0, 0, r, 0, Math.PI * 2);
  return p;
}

/** Forme de chaque type d'ennemi (orientée vers +x). */
const ENEMY_SHAPES: Record<EnemyKind, (r: number) => { outer: Path2D; inner: Path2D }> = {
  chaser: (r) => ({ outer: regular(4, r), inner: regular(4, r * 0.42) }),
  swarmer: (r) => ({
    outer: polygon([
      [r * 1.2, 0],
      [-r * 0.8, r * 0.85],
      [-r * 0.8, -r * 0.85],
    ]),
    inner: circle(r * 0.22),
  }),
  tank: (r) => ({ outer: regular(6, r), inner: regular(6, r * 0.55, Math.PI / 6) }),
  shooter: (r) => {
    const inner = polygon([
      [r * 0.75, 0],
      [-r * 0.2, r * 0.38],
      [-r * 0.2, -r * 0.38],
    ]);
    return { outer: circle(r), inner };
  },
  boss: (r) => {
    // Étoile à 8 branches autour d'un noyau hexagonal.
    const pts: [number, number][] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.72;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    return { outer: polygon(pts), inner: regular(6, r * 0.42) };
  },
};

/** Texture d'un ennemi. `flash` = version toute blanche quand il est touché. */
function enemyTexture(kind: EnemyKind, flash: boolean): Texture {
  const r = CONFIG.enemies.types[kind].radius;
  const size = 2 * (r + PAD);
  const color = flash ? 0xffffff : CONFIG.colors[kind];
  return canvasTexture(size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    const { outer, inner } = ENEMY_SHAPES[kind](r);
    ctx.fillStyle = css(color, flash ? 0.8 : 0.15);
    ctx.fill(outer);
    neonStroke(ctx, outer, color, kind === 'boss' ? 4 : kind === 'tank' ? 3.2 : 2.6, kind === 'boss' ? 16 : 10);
    neonStroke(ctx, inner, color, 2, 6);
  });
}

/** Gemme d'XP : petit losange blanc (coloré par `tint`). */
function gemTexture(): Texture {
  const r = 6;
  const size = 2 * (r + 10);
  return canvasTexture(size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    const p = polygon([
      [0, -r * 1.3],
      [r, 0],
      [0, r * 1.3],
      [-r, 0],
    ]);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill(p);
    neonStroke(ctx, p, 0xffffff, 2, 7);
  });
}

/** Missile : fuselage pointu orienté vers +x. */
function missileTexture(): Texture {
  const size = 2 * (10 + PAD);
  return canvasTexture(size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    const p = polygon([
      [10, 0],
      [-6, 5],
      [-3, 0],
      [-6, -5],
    ]);
    ctx.fillStyle = css(CONFIG.colors.missile, 0.4);
    ctx.fill(p);
    neonStroke(ctx, p, CONFIG.colors.missile, 2, 8);
  });
}

/** Drone : petit hexagone avec un cœur lumineux. */
function droneTexture(): Texture {
  const r = CONFIG.weapons.drones.radius;
  const size = 2 * (r + PAD);
  return canvasTexture(size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    const p = regular(6, r);
    ctx.fillStyle = css(CONFIG.colors.drone, 0.25);
    ctx.fill(p);
    neonStroke(ctx, p, CONFIG.colors.drone, 2.2, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fill(circle(r * 0.3));
  });
}

/** Projectile en forme de comète (tête brillante + traînée) orienté vers +x. */
function bulletTexture(): Texture {
  const r = CONFIG.weapons.blaster.bulletRadius;
  const len = 30;
  const w = len + r * 2 + PAD;
  const h = r * 2 + PAD;
  return canvasTexture(w, h, (ctx) => {
    const cy = h / 2;
    const headX = w - PAD / 2 - r;
    const tailX = PAD / 2;
    const grad = ctx.createLinearGradient(tailX, 0, headX, 0);
    grad.addColorStop(0, css(CONFIG.colors.bullet, 0));
    grad.addColorStop(1, css(CONFIG.colors.bullet, 1));
    ctx.save();
    ctx.shadowColor = css(CONFIG.colors.bullet);
    ctx.shadowBlur = 8 * RES;
    ctx.strokeStyle = grad;
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 1.3;
    ctx.beginPath();
    ctx.moveTo(tailX, cy);
    ctx.lineTo(headX, cy);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(headX, cy, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

/** Point lumineux doux, blanc (coloré ensuite par `tint`). */
function glowDotTexture(): Texture {
  const s = 64;
  return canvasTexture(s, s, (ctx) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/** Étincelle allongée, blanche (colorée par `tint`), orientée vers +x. */
function sparkTexture(): Texture {
  const w = 32;
  const h = 10;
  return canvasTexture(w, h, (ctx) => {
    ctx.translate(w / 2, h / 2);
    ctx.scale(1, h / w);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Anneau d'onde de choc, blanc (coloré par `tint`). */
function ringTexture(): Texture {
  const s = 128;
  return canvasTexture(s, s, (ctx) => {
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10 * RES;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 14, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** Une couche d'étoiles qui se répète (avec quelques nébuleuses pour la plus lointaine). */
export function starLayerTexture(size: number, stars: number, maxRadius: number, nebulas: number): Texture {
  return canvasTexture(size, size, (ctx) => {
    const tints = ['255,255,255', '180,220,255', '255,190,240', '190,255,250'];
    // Nébuleuses dessinées 9 fois (décalées) pour se raccorder sans couture.
    for (let n = 0; n < nebulas; n++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = size * (0.15 + Math.random() * 0.2);
      const c = Math.random() < 0.5 ? '120,40,200' : '0,120,180';
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const g = ctx.createRadialGradient(x + ox * size, y + oy * size, 0, x + ox * size, y + oy * size, r);
          g.addColorStop(0, `rgba(${c},0.10)`);
          g.addColorStop(1, `rgba(${c},0)`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, size, size);
        }
      }
    }
    for (let i = 0; i < stars; i++) {
      const r = 0.3 + Math.random() * maxRadius;
      const a = 0.3 + Math.random() * 0.7;
      ctx.fillStyle = `rgba(${tints[(Math.random() * tints.length) | 0]},${a})`;
      ctx.beginPath();
      ctx.arc(r + Math.random() * (size - 2 * r), r + Math.random() * (size - 2 * r), r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Case de la grille néon du sol. */
export function gridTexture(cell: number): Texture {
  return canvasTexture(cell, cell, (ctx) => {
    ctx.strokeStyle = css(CONFIG.colors.grid, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0.5, 0);
    ctx.lineTo(0.5, cell);
    ctx.moveTo(0, 0.5);
    ctx.lineTo(cell, 0.5);
    ctx.stroke();
  });
}

export interface GameTextures {
  ship: Texture;
  enemies: Record<EnemyKind, { normal: Texture; flash: Texture }>;
  gem: Texture;
  missile: Texture;
  drone: Texture;
  bullet: Texture;
  /** Position de la tête du projectile dans sa texture (0..1), pour l'ancrage. */
  bulletAnchorX: number;
  dot: Texture;
  spark: Texture;
  ring: Texture;
}

let cache: GameTextures | null = null;

export function textures(): GameTextures {
  if (!cache) {
    const bullet = bulletTexture();
    const r = CONFIG.weapons.blaster.bulletRadius;
    const enemies = {} as GameTextures['enemies'];
    for (const k of ENEMY_KINDS) enemies[k] = { normal: enemyTexture(k, false), flash: enemyTexture(k, true) };
    cache = {
      ship: shipTexture(),
      enemies,
      gem: gemTexture(),
      missile: missileTexture(),
      drone: droneTexture(),
      bullet,
      bulletAnchorX: (bullet.width - PAD / 2 - r) / bullet.width,
      dot: glowDotTexture(),
      spark: sparkTexture(),
      ring: ringTexture(),
    };
  }
  return cache;
}
