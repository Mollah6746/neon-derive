/** Réserve d'objets réutilisables : évite de créer/détruire des objets en pleine partie. */
export class Pool<T> {
  private readonly free: T[] = [];

  constructor(
    private readonly factory: () => T,
    preallocate = 0,
  ) {
    for (let i = 0; i < preallocate; i++) this.free.push(factory());
  }

  acquire(): T {
    return this.free.pop() ?? this.factory();
  }

  release(item: T): void {
    this.free.push(item);
  }
}

/** Retire l'élément d'indice i en O(1) (l'ordre n'est pas conservé). */
export function swapRemove<T>(list: T[], i: number): void {
  const last = list.length - 1;
  if (i !== last) list[i] = list[last];
  list.pop();
}
