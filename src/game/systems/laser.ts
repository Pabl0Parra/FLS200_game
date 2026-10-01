import { BUOY, LASER } from '../tuning';

/* Auto-firing LIDAR. Open water: vertical survey beam, skyward.
   Boss duel (Phase 2+): the head swings 90° and scans broadside. */

export type LaserMode = 'vertical' | 'horizontal';

export interface BoltSpec {
  /** offset from the muzzle */
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  dmg: number;
  /** beam thickness */
  w: number;
}

export function boltPattern(level: number, mode: LaserMode): BoltSpec[] {
  const lv = Math.min(LASER.maxLevel, Math.max(1, Math.floor(level) || 1));
  const out: BoltSpec[] = [];
  if (mode === 'vertical') {
    const vy = -LASER.verticalSpeed;
    const mk = (ox: number, vx: number, dmg: number, w: number) => out.push({ ox, oy: 0, vx, vy, dmg, w });
    if (lv === 1) mk(0, 0, 1, 4);
    if (lv >= 2) { mk(-12, 0, 1, 3.5); mk(12, 0, 1, 3.5); }
    if (lv >= 3) mk(0, 0, 2, 5);
    if (lv >= 4) { mk(-18, -110, 1, 3); mk(18, 110, 1, 3); }
  } else {
    const vx = LASER.horizontalSpeed;
    const mk = (oy: number, vy: number, dmg: number, w: number) => out.push({ ox: 0, oy, vx, vy, dmg, w });
    if (lv === 1) mk(0, 0, 1, 4);
    if (lv >= 2) { mk(-9, 0, 1, 3.5); mk(9, 0, 1, 3.5); }
    if (lv >= 3) mk(0, 0, 2, 5);
    if (lv >= 4) { mk(-16, -80, 1, 3); mk(16, 80, 1, 3); }
  }
  return out;
}

export const fireInterval = (rapid: boolean): number => (rapid ? LASER.rapidInterval : LASER.interval);

export function muzzle(mode: LaserMode, x: number, y: number): { x: number; y: number } {
  return mode === 'vertical' ? { x, y: y - BUOY.tipOffset } : { x: x + 10, y: y - 56 };
}
