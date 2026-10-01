import { describe, expect, it } from 'vitest';
import { BUOY, LASER } from '../tuning';
import { boltPattern, fireInterval, muzzle } from './laser';

const dmg = (level: number) => boltPattern(level, 'vertical').reduce((n, b) => n + b.dmg, 0);

describe('laser', () => {
  it('fires 1, 2, 3, 5 bolts at levels 1-4', () => {
    expect([1, 2, 3, 4].map((l) => boltPattern(l, 'vertical').length)).toEqual([1, 2, 3, 5]);
    expect([1, 2, 3, 4].map((l) => boltPattern(l, 'horizontal').length)).toEqual([1, 2, 3, 5]);
  });

  it('grows total damage with level', () => {
    expect([1, 2, 3, 4].map(dmg)).toEqual([1, 2, 4, 6]);
  });

  it('fires skyward in open water and broadside in duels', () => {
    for (const b of boltPattern(4, 'vertical')) expect(b.vy).toBe(-LASER.verticalSpeed);
    for (const b of boltPattern(4, 'horizontal')) expect(b.vx).toBe(LASER.horizontalSpeed);
  });

  it('clamps out-of-range and junk levels', () => {
    expect(boltPattern(0, 'vertical')).toEqual(boltPattern(1, 'vertical'));
    expect(boltPattern(Number.NaN, 'vertical')).toEqual(boltPattern(1, 'vertical'));
    expect(boltPattern(9, 'vertical')).toEqual(boltPattern(4, 'vertical'));
  });

  it('fires faster with rapid fire', () => {
    expect(fireInterval(false)).toBe(LASER.interval);
    expect(fireInterval(true)).toBe(LASER.rapidInterval);
  });

  it('places the muzzle at the LIDAR head', () => {
    expect(muzzle('vertical', 200, 400)).toEqual({ x: 200, y: 400 - BUOY.tipOffset });
    expect(muzzle('horizontal', 200, 400)).toEqual({ x: 210, y: 344 });
  });
});
