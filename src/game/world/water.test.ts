import { describe, expect, it } from 'vitest';
import { SWELL_DAY, VIEW } from '../tuning';
import { heightAt, slopeAt } from './water';

describe('water', () => {
  it('is flat at the sea line with zero amplitude', () => {
    const flat = { amp: 0, freq: 1, speed: 1 };
    expect(heightAt(123, 4.5, flat)).toBe(VIEW.seaY);
    expect(slopeAt(123, 4.5, flat)).toBe(0);
  });

  it('stays within 1.55x amplitude of the sea line', () => {
    for (let x = 0; x <= VIEW.width; x += 7) {
      for (let t = 0; t < 10; t += 0.37) {
        const y = heightAt(x, t, SWELL_DAY);
        expect(Math.abs(y - VIEW.seaY)).toBeLessThanOrEqual(SWELL_DAY.amp * 1.55 + 1e-9);
      }
    }
  });

  it('scales deviation linearly with amplitude', () => {
    const a = heightAt(300, 2, { amp: 5, freq: 1, speed: 1 }) - VIEW.seaY;
    const b = heightAt(300, 2, { amp: 10, freq: 1, speed: 1 }) - VIEW.seaY;
    expect(b).toBeCloseTo(a * 2);
  });

  it('moves over time', () => {
    expect(heightAt(300, 0, SWELL_DAY)).not.toBeCloseTo(heightAt(300, 1, SWELL_DAY));
  });

  it('honours a custom sea line', () => {
    expect(heightAt(0, 0, { amp: 0, freq: 1, speed: 1 }, 250)).toBe(250);
  });
});
