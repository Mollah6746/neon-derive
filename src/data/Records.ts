import type { DeathCause } from '../core/World';
import type { WeaponId } from '../upgrades/catalog';
import type { RunMode } from './challenge';

/** Une partie terminée, telle qu'elle est enregistrée dans le navigateur. */
export interface RunRecord {
  /** Date et heure de fin (ISO). */
  playedAt: string;
  mode: 'defi' | 'libre';
  /** Date du défi (AAAA-MM-JJ) ou graine de la partie libre. */
  challenge: string;
  score: number;
  /** Temps de survie en secondes. */
  time: number;
  level: number;
  kills: number;
  bosses: number;
  cause: DeathCause | null;
  killerBoss: string | null;
  /** Niveau final de chaque arme obtenue. */
  weapons: Partial<Record<WeaponId, number>>;
  /** Dégâts infligés par chaque arme. */
  damage: Partial<Record<WeaponId, number>>;
}

export interface SaveResult {
  /** Meilleur score toutes parties confondues, avant celle-ci. */
  previousBest: number;
  isBest: boolean;
  /** Meilleur score sur la même graine (même défi), avant celle-ci. */
  previousBestSameSeed: number;
}

const KEY = 'neon-derive:parties';
const MAX_RECORDS = 500;

export function recordKey(mode: RunMode): string {
  return mode.kind === 'defi' ? mode.date : String(mode.seed);
}

/** Historique des parties, stocké localement (localStorage). */
export class Records {
  private cache: RunRecord[] | null = null;

  all(): RunRecord[] {
    if (!this.cache) {
      try {
        const data = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        this.cache = Array.isArray(data) ? (data as RunRecord[]) : [];
      } catch {
        this.cache = [];
      }
    }
    return this.cache;
  }

  best(): number {
    return this.all().reduce((m, r) => Math.max(m, r.score), 0);
  }

  bestFor(mode: RunMode): number {
    const key = recordKey(mode);
    return this.all()
      .filter((r) => r.mode === mode.kind && r.challenge === key)
      .reduce((m, r) => Math.max(m, r.score), 0);
  }

  add(record: RunRecord, mode: RunMode): SaveResult {
    const previousBest = this.best();
    const previousBestSameSeed = this.bestFor(mode);
    const list = this.all();
    list.push(record);
    if (list.length > MAX_RECORDS) list.splice(0, list.length - MAX_RECORDS);
    this.save();
    return { previousBest, isBest: record.score > previousBest, previousBestSameSeed };
  }

  clear(): void {
    this.cache = [];
    this.save();
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.cache ?? []));
    } catch {
      // Stockage plein ou indisponible : l'historique reste en mémoire pour la session.
    }
  }
}
