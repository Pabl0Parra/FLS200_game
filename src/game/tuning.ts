/* Every balance number in the game. Grouped by system; v2 values are the
   starting point (rescaled from the 880x520 v2 view), free to rebalance. */

export const VIEW = {
  width: 960,
  height: 540,
  /** mean waterline */
  seaY: 400,
} as const;

export const TIME = {
  /** longest frame a gameplay step may consume, so a resumed tab never tunnels */
  maxDtMs: 33,
} as const;

export const BUOY = {
  width: 86,
  height: 88,
  speed: 300,
  maxHp: 6,
  /** LIDAR head height above the waterline anchor */
  tipOffset: 72,
  hitR: 26,
  jumpV: -480,
  doubleJumpV: -430,
  airJumps: 1,
  gravity: 1150,
  coyote: 0.09,
  xMin: 60,
  xMax: 840,
  diveTime: 0.8,
  diveDepth: 46,
  diveCd: 2.4,
  /** touch steering: stop inside the deadzone, chase at gain * distance */
  pointerDeadzone: 6,
  pointerGain: 8,
  pointerMaxMul: 1.1,
  /** how hard the floating buoy snaps to the surface (per second) */
  settle: 14,
  tiltPerSlope: 0.8,
  airTilt: 0.0002,
} as const;

export const INPUT = {
  jumpBuffer: 0.12,
  diveBuffer: 0.15,
} as const;

export const LASER = {
  interval: 0.21,
  rapidInterval: 0.11,
  verticalSpeed: 560,
  horizontalSpeed: 620,
  maxLevel: 4,
  boltLength: 16,
  color: 0x9fe870,
} as const;

/** Day swell: multipliers on the base sum-of-sines (see world/water.ts) */
export const SWELL_DAY = {
  amp: 9,
  freq: 1,
  speed: 1,
} as const;

export const HUD = {
  updateHz: 8,
} as const;
