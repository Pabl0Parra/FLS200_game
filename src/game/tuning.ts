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

/* Wind park parallax. speed = fraction of the world scroll; gaps are the
   spacing between neighbours; haze fades a layer toward the horizon colour. */
const layer = (
  speed: number, scale: [number, number], gap: [number, number],
  spin: [number, number], margin: number, haze: number,
) => ({
  speed, scaleMin: scale[0], scaleMax: scale[1], gapMin: gap[0], gapMax: gap[1],
  spinMin: spin[0], spinMax: spin[1], margin, haze,
});

export const PARK = {
  /** world scroll speed in px/s (the buoy's cruise speed) */
  scroll: 120,
  far: layer(0.18, [0.2, 0.28], [60, 130], [0.5, 0.9], 40, 0.62),
  mid: layer(0.42, [0.42, 0.56], [170, 290], [0.6, 1.0], 90, 0.34),
  near: layer(1, [0.88, 1.12], [420, 640], [0.9, 1.4], 140, 0),
  substation: layer(0.3, [0.55, 0.7], [1100, 1600], [0, 0], 160, 0.42),
  /** synchronised aviation-light flash: seconds per cycle, fraction lit */
  blinkPeriod: 1.5,
  blinkOn: 0.6,
} as const;
