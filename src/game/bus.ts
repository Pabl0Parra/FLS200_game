import type { Settings } from './save';

/* React ⇄ Phaser bridge. Neither side reaches into the other's internals. */

type Args<T> = [T] extends [void] ? [] : [payload: T];
type Handler<T> = (...args: Args<T>) => void;

export class Bus<E extends object> {
  private handlers = new Map<keyof E, Set<unknown>>();

  on<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    return () => this.off(event, handler);
  }

  off<K extends keyof E>(event: K, handler: Handler<E[K]>): void {
    this.handlers.get(event)?.delete(handler);
  }

  emit<K extends keyof E>(event: K, ...args: Args<E[K]>): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of [...set]) (h as Handler<E[K]>)(...args);
  }

  listenerCount(event: keyof E): number {
    return this.handlers.get(event)?.size ?? 0;
  }

  clear(): void {
    this.handlers.clear();
  }
}

export interface HudState {
  hp: number;
  maxHp: number;
  score: number;
  level: number;
  laser: number;
  /** 0..1, 1 = dive ready */
  diveCharge: number;
}

export interface BusEvents {
  /* Phaser → React */
  'boot:ready': void;
  'hud:update': HudState;
  'level:start': { level: number; name: string };
  /* React → Phaser */
  'game:start': { fromCheckpoint: boolean; level: number };
  'game:pause': void;
  'game:resume': void;
  'game:quit': void;
  'settings:change': Settings;
  'input:move': { pointerX: number | null };
  'input:hop': void;
  'input:dive': void;
}

export const bus = new Bus<BusEvents>();
