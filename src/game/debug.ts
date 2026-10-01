/* Dev-only URL flags: ?level=&phase=&god=&speed=
   Used by the Playwright smoke run and the trailer capture tooling. */

export const PHASES = ['day', 'dusk', 'night', 'storm', 'port'] as const;
export type PhaseName = (typeof PHASES)[number];

export interface DebugFlags {
  /** start directly at this level (1..99) */
  level: number | null;
  /** force a day-cycle phase (used from Phase 3 on) */
  phase: PhaseName | null;
  /** buoy cannot be hurt (used from Phase 2 on) */
  god: boolean;
  /** gameplay time multiplier, 0.1..4 */
  speed: number;
}

export const NO_FLAGS: DebugFlags = { level: null, phase: null, god: false, speed: 1 };

export function parseDebugFlags(search: string): DebugFlags {
  const q = new URLSearchParams(search);

  const lv = Number(q.get('level'));
  const level = q.get('level') && Number.isInteger(lv) && lv >= 1 && lv <= 99 ? lv : null;

  const ph = (q.get('phase') ?? '').toLowerCase();
  const phase = (PHASES as readonly string[]).includes(ph) ? (ph as PhaseName) : null;

  const g = q.get('god');
  const god = g === '1' || g === 'true';

  const sp = Number.parseFloat(q.get('speed') ?? '');
  const speed = Number.isFinite(sp) && sp > 0 ? Math.min(4, Math.max(0.1, sp)) : 1;

  return { level, phase, god, speed };
}

export function getDebugFlags(): DebugFlags {
  if (!import.meta.env.DEV || typeof window === 'undefined') return NO_FLAGS;
  return parseDebugFlags(window.location.search);
}

export const wantsAutostart = (f: DebugFlags): boolean => f.level !== null || f.phase !== null;

/* Dev-only test hook read by e2e/smoke.spec.ts */
export interface BuoySnapshot {
  x: number;
  y: number;
  airborne: boolean;
  depth: number;
  airJumps: number;
}

declare global {
  interface Window {
    __BUOY__?: {
      buoy?: () => BuoySnapshot;
      listenerCount?: (event: string) => number;
    };
  }
}
