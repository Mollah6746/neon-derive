export const rand = (min: number, max: number): number => min + Math.random() * (max - min);

export const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);

/** Interpolation exponentielle indépendante du nombre d'images par seconde. */
export const damp = (current: number, target: number, rate: number, dt: number): number =>
  target + (current - target) * Math.exp(-rate * dt);
