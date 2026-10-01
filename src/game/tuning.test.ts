import { describe, expect, it } from 'vitest';
import { BUOY, HUD, INPUT, LASER, SWELL_DAY, TIME, VIEW } from './tuning';

describe('tuning sanity', () => {
  it('uses the 960x540 logical view with the sea inside it', () => {
    expect(VIEW.width).toBe(960);
    expect(VIEW.height).toBe(540);
    expect(VIEW.seaY).toBeGreaterThan(0);
    expect(VIEW.seaY).toBeLessThan(VIEW.height);
  });

  it('keeps the buoy lane on screen', () => {
    expect(BUOY.xMin).toBeGreaterThan(0);
    expect(BUOY.xMin).toBeLessThan(BUOY.xMax);
    expect(BUOY.xMax).toBeLessThan(VIEW.width);
  });

  it('has upward jumps and downward gravity', () => {
    expect(BUOY.jumpV).toBeLessThan(0);
    expect(BUOY.doubleJumpV).toBeLessThan(0);
    expect(BUOY.gravity).toBeGreaterThan(0);
  });

  it('lets a dive finish before the cooldown ends', () => {
    expect(BUOY.diveCd).toBeGreaterThan(BUOY.diveTime);
  });

  it('has positive rates, buffers and intervals', () => {
    for (const n of [
      BUOY.speed, BUOY.maxHp, BUOY.coyote, BUOY.diveDepth, BUOY.settle,
      INPUT.jumpBuffer, INPUT.diveBuffer,
      LASER.interval, LASER.rapidInterval, LASER.verticalSpeed, LASER.horizontalSpeed,
      SWELL_DAY.amp, SWELL_DAY.freq, SWELL_DAY.speed,
      HUD.updateHz, TIME.maxDtMs,
    ]) {
      expect(n).toBeGreaterThan(0);
    }
    expect(LASER.rapidInterval).toBeLessThan(LASER.interval);
  });

  it('caps HUD updates at 8 per second', () => {
    expect(HUD.updateHz).toBeLessThanOrEqual(8);
  });
});
