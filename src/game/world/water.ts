import { VIEW } from '../tuning';

/** Swell shape. The Director (Phase 3) blends these per backscene. */
export interface Swell {
  amp: number;
  freq: number;
  speed: number;
}

/** Surface height at x: v2's two-sine swell, scaled by the swell params. */
export function heightAt(x: number, t: number, swell: Swell, seaY: number = VIEW.seaY): number {
  return (
    seaY +
    Math.sin(x * 0.011 * swell.freq + t * 1.3 * swell.speed) * swell.amp +
    Math.sin(x * 0.027 * swell.freq + t * 0.8 * swell.speed) * swell.amp * 0.55
  );
}

export function slopeAt(x: number, t: number, swell: Swell, seaY: number = VIEW.seaY): number {
  return (heightAt(x + 16, t, swell, seaY) - heightAt(x - 16, t, swell, seaY)) / 32;
}
