/**
 * Clavier. On lit `event.code` (position physique de la touche) :
 * ZQSD sur un clavier AZERTY = WASD sur un clavier QWERTY.
 */
const UP = ['KeyW', 'ArrowUp'];
const DOWN = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const BLOCKED = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export class Input {
  private readonly down = new Set<string>();
  private readonly handlers = new Map<string, () => void>();
  /** Joystick tactile éventuel, utilisé quand aucune touche de direction n'est enfoncée. */
  private analog: (() => { x: number; y: number }) | null = null;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.handlers.get(e.code)?.();
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  /** Action déclenchée une fois à l'appui d'une touche. */
  onPress(code: string, handler: () => void): void {
    this.handlers.set(code, handler);
  }

  setAnalog(source: () => { x: number; y: number }): void {
    this.analog = source;
  }

  private any(codes: string[]): boolean {
    return codes.some((c) => this.down.has(c));
  }

  /** Direction de déplacement normalisée. */
  moveVector(): { x: number; y: number } {
    let x = (this.any(RIGHT) ? 1 : 0) - (this.any(LEFT) ? 1 : 0);
    let y = (this.any(DOWN) ? 1 : 0) - (this.any(UP) ? 1 : 0);
    if (x === 0 && y === 0 && this.analog) return this.analog();
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }
}
