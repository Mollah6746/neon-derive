import { CONFIG } from '../config';

/** Écran tactile comme moyen de pointage principal (téléphone, tablette). */
export function prefersTouch(): boolean {
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/**
 * Joystick virtuel : il apparaît là où le doigt se pose et suit le doigt
 * s'il s'éloigne trop, pour changer de direction sans le relever.
 * La souris est ignorée : les commandes sur ordinateur ne changent pas.
 */
export class Joystick {
  /** Faux tant que le jeu n'attend pas de déplacement (menus, pause…). */
  enabled = false;
  private readonly base: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private pointerId: number | null = null;
  private ox = 0;
  private oy = 0;
  private vx = 0;
  private vy = 0;

  constructor(surface: HTMLElement, overlay: HTMLElement) {
    this.base = document.createElement('div');
    this.base.className = 'joystick hidden';
    this.knob = document.createElement('div');
    this.knob.className = 'joystick-knob';
    const size = CONFIG.touch.joystickRadius * 2;
    Object.assign(this.base.style, { width: `${size}px`, height: `${size}px`, margin: `${-size / 2}px 0 0 ${-size / 2}px` });
    this.base.appendChild(this.knob);
    overlay.appendChild(this.base);

    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !this.enabled || this.pointerId !== null) return;
      e.preventDefault();
      this.pointerId = e.pointerId;
      surface.setPointerCapture?.(e.pointerId);
      this.ox = e.clientX;
      this.oy = e.clientY;
      this.vx = this.vy = 0;
      this.base.classList.remove('hidden');
      this.draw(0, 0);
    });
    surface.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.pointerId) this.move(e.clientX, e.clientY);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.pointerId) this.release();
    };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
    // Pas de menu contextuel sur un appui long.
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Direction et intensité (longueur de 0 à 1). */
  vector(): { x: number; y: number } {
    return { x: this.vx, y: this.vy };
  }

  /** Lâche le joystick (changement d'écran, pause). */
  release(): void {
    this.pointerId = null;
    this.vx = this.vy = 0;
    this.base.classList.add('hidden');
  }

  private move(x: number, y: number): void {
    const { joystickRadius: r, deadZone } = CONFIG.touch;
    let dx = x - this.ox;
    let dy = y - this.oy;
    const dist = Math.hypot(dx, dy);
    if (dist > r) {
      // La base glisse derrière le doigt.
      this.ox = x - (dx / dist) * r;
      this.oy = y - (dy / dist) * r;
      dx = x - this.ox;
      dy = y - this.oy;
    }
    const len = Math.min(dist, r) / r;
    const strength = len <= deadZone ? 0 : (len - deadZone) / (1 - deadZone);
    const angle = Math.atan2(dy, dx);
    this.vx = strength * Math.cos(angle);
    this.vy = strength * Math.sin(angle);
    this.draw(dx, dy);
  }

  private draw(dx: number, dy: number): void {
    this.base.style.transform = `translate(${this.ox}px, ${this.oy}px)`;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}
