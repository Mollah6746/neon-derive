/**
 * Grille spatiale : retrouve rapidement les objets proches d'un point,
 * pour les collisions et la séparation entre ennemis.
 */
export class SpatialGrid<T extends { x: number; y: number }> {
  private readonly cells = new Map<number, T[]>();
  private readonly spare: T[][] = [];

  constructor(private readonly cellSize: number) {}

  private static key(cx: number, cy: number): number {
    return ((cx & 0xffff) << 16) | (cy & 0xffff);
  }

  clear(): void {
    for (const list of this.cells.values()) {
      list.length = 0;
      this.spare.push(list);
    }
    this.cells.clear();
  }

  insert(item: T): void {
    const k = SpatialGrid.key(Math.floor(item.x / this.cellSize), Math.floor(item.y / this.cellSize));
    let list = this.cells.get(k);
    if (!list) {
      list = this.spare.pop() ?? [];
      this.cells.set(k, list);
    }
    list.push(item);
  }

  /** Remplit `out` avec les objets des cases qui touchent le cercle (x, y, r). */
  query(x: number, y: number, r: number, out: T[]): T[] {
    out.length = 0;
    const cs = this.cellSize;
    const x0 = Math.floor((x - r) / cs);
    const x1 = Math.floor((x + r) / cs);
    const y0 = Math.floor((y - r) / cs);
    const y1 = Math.floor((y + r) / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const list = this.cells.get(SpatialGrid.key(cx, cy));
        if (list) for (let i = 0; i < list.length; i++) out.push(list[i]);
      }
    }
    return out;
  }
}
