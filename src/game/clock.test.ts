import { describe, expect, it } from 'vitest';
import { frameSeconds } from './clock';
import { TIME } from './tuning';

describe('frameSeconds', () => {
  it('converts a normal frame to seconds', () => {
    expect(frameSeconds(16)).toBeCloseTo(0.016);
  });

  it('clamps a long frame (backgrounded tab) to the max delta', () => {
    expect(frameSeconds(5000)).toBeCloseTo(TIME.maxDtMs / 1000);
  });

  it('scales by the debug speed after clamping', () => {
    expect(frameSeconds(5000, 2)).toBeCloseTo((TIME.maxDtMs / 1000) * 2);
  });

  it('returns 0 for zero, negative or non-finite deltas', () => {
    expect(frameSeconds(0)).toBe(0);
    expect(frameSeconds(-10)).toBe(0);
    expect(frameSeconds(Number.NaN)).toBe(0);
    expect(frameSeconds(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
