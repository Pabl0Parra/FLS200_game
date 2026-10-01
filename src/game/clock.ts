import { TIME } from './tuning';

/** Phaser's frame delta (ms) → gameplay seconds: clamped, then scaled by debug speed. */
export function frameSeconds(deltaMs: number, speed = 1): number {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return 0;
  return (Math.min(deltaMs, TIME.maxDtMs) / 1000) * speed;
}
