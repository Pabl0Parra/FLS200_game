import { BUOY, VIEW } from '../tuning';

/* Pure buoy motion: sail, ride the swell, hop + one air jump, dive.
   Mutates the state in place (called every frame). Drawn y = y + depth. */

export interface BuoyState {
  x: number;
  /** waterline anchor y (not including dive depth) */
  y: number;
  vx: number;
  vy: number;
  airborne: boolean;
  coyote: number;
  airJumps: number;
  /** seconds of dive remaining */
  dive: number;
  diveCd: number;
  depth: number;
}

export interface BuoyIntent {
  /** -1 left, 0 none, 1 right */
  axis: number;
  /** touch steering target in logical px; overrides axis */
  pointerX: number | null;
  jump: boolean;
  dive: boolean;
}

export type BuoyEvent = 'hop' | 'doubleJump' | 'dive' | 'surface' | 'land';

export interface BuoyStep {
  events: BuoyEvent[];
  usedJump: boolean;
  usedDive: boolean;
}

export function createBuoy(x = 200, y: number = VIEW.seaY): BuoyState {
  return {
    x, y, vx: 0, vy: 0,
    airborne: false, coyote: 0, airJumps: BUOY.airJumps,
    dive: 0, diveCd: 0, depth: 0,
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function stepBuoy(
  s: BuoyState,
  intent: BuoyIntent,
  dt: number,
  surfaceAt: (x: number) => number,
): BuoyStep {
  const events: BuoyEvent[] = [];
  let usedJump = false;
  let usedDive = false;

  /* sail */
  if (intent.pointerX !== null) {
    const tx = intent.pointerX - s.x;
    s.vx = Math.abs(tx) < BUOY.pointerDeadzone
      ? 0
      : Math.sign(tx) * Math.min(Math.abs(tx) * BUOY.pointerGain, BUOY.speed * BUOY.pointerMaxMul);
  } else {
    s.vx = Math.sign(intent.axis) * BUOY.speed;
  }
  s.x = clamp(s.x + s.vx * dt, BUOY.xMin, BUOY.xMax);

  /* hop (with coyote time), then one air jump */
  s.coyote = s.airborne ? Math.max(0, s.coyote - dt) : BUOY.coyote;
  if (intent.jump && s.dive <= 0 && (!s.airborne || s.coyote > 0)) {
    s.airborne = true;
    s.vy = BUOY.jumpV;
    s.coyote = 0;
    usedJump = true;
    events.push('hop');
  } else if (intent.jump && s.airborne && s.airJumps > 0) {
    s.airJumps -= 1;
    s.vy = BUOY.doubleJumpV;
    usedJump = true;
    events.push('doubleJump');
  }

  /* dive: slip under the surface for a beat */
  s.diveCd = Math.max(0, s.diveCd - dt);
  if (intent.dive && !s.airborne && s.dive <= 0 && s.diveCd <= 0) {
    s.dive = BUOY.diveTime;
    s.diveCd = BUOY.diveCd;
    usedDive = true;
    events.push('dive');
  }
  if (s.dive > 0) {
    s.dive = Math.max(0, s.dive - dt);
    const q = 1 - s.dive / BUOY.diveTime;
    s.depth = Math.sin(q * Math.PI) * BUOY.diveDepth;
    if (s.dive === 0) {
      s.depth = 0;
      events.push('surface');
    }
  }

  /* fall and land, or float on the swell */
  const surf = surfaceAt(s.x);
  if (s.airborne) {
    s.vy += BUOY.gravity * dt;
    s.y += s.vy * dt;
    if (s.vy > 0 && s.y >= surf) {
      s.y = surf;
      s.vy = 0;
      s.airborne = false;
      s.airJumps = BUOY.airJumps;
      events.push('land');
    }
  } else {
    s.y += (surf - s.y) * Math.min(1, dt * BUOY.settle);
  }

  return { events, usedJump, usedDive };
}
