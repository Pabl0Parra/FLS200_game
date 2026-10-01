import { describe, expect, it } from 'vitest';
import { frameSeconds } from '../clock';
import { BUOY } from '../tuning';
import { createBuoy, stepBuoy, type BuoyEvent, type BuoyIntent, type BuoyState } from './buoyModel';

const SEA = 400;
const flat = () => SEA;
const DT = 1 / 60;
const idle: BuoyIntent = { axis: 0, pointerX: null, jump: false, dive: false };

/** Step `seconds` of idle frames, collecting events. */
function run(s: BuoyState, seconds: number, intent: BuoyIntent = idle): BuoyEvent[] {
  const events: BuoyEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) events.push(...stepBuoy(s, intent, DT, flat).events);
  return events;
}

describe('buoy: sailing', () => {
  it('sails at full speed with the keys', () => {
    const s = createBuoy(200, SEA);
    run(s, 0.1, { ...idle, axis: 1 });
    expect(s.x).toBeCloseTo(200 + BUOY.speed * 0.1, 0);
  });

  it('stays inside the lane', () => {
    const r = createBuoy(BUOY.xMax - 5, SEA);
    run(r, 1, { ...idle, axis: 1 });
    expect(r.x).toBe(BUOY.xMax);
    const l = createBuoy(BUOY.xMin + 5, SEA);
    run(l, 1, { ...idle, axis: -1 });
    expect(l.x).toBe(BUOY.xMin);
  });

  it('chases a touch pointer and stops inside the deadzone', () => {
    const s = createBuoy(200, SEA);
    run(s, 2, { ...idle, pointerX: 500 });
    expect(Math.abs(s.x - 500)).toBeLessThan(BUOY.pointerDeadzone);
    expect(s.vx).toBe(0);
  });

  it('rides the swell when floating', () => {
    const s = createBuoy(200, SEA);
    for (let i = 0; i < 60; i++) stepBuoy(s, idle, DT, () => SEA + 10);
    expect(s.y).toBeCloseTo(SEA + 10, 0);
  });
});

describe('buoy: hop and air jump', () => {
  it('hops from the surface, peaks, and lands with the air jump refilled', () => {
    const s = createBuoy(200, SEA);
    const first = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(first).toMatchObject({ usedJump: true, events: ['hop'] });
    expect(s.airborne).toBe(true);

    let peak = s.y;
    const events: BuoyEvent[] = [];
    for (let i = 0; i < 120 && s.airborne; i++) {
      events.push(...stepBuoy(s, idle, DT, flat).events);
      peak = Math.min(peak, s.y);
    }
    expect(SEA - peak).toBeGreaterThan(90);
    expect(events).toContain('land');
    expect(s.y).toBe(SEA);
    expect(s.airJumps).toBe(BUOY.airJumps);
  });

  it('allows exactly one air jump', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, jump: true }, DT, flat);
    run(s, 0.1);
    const second = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(second).toMatchObject({ usedJump: true, events: ['doubleJump'] });
    expect(s.vy).toBeCloseTo(BUOY.doubleJumpV + BUOY.gravity * DT);
    const third = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(third.usedJump).toBe(false);
    expect(third.events).not.toContain('doubleJump');
  });

  it('never tunnels through the water on a clamped long frame', () => {
    const s = createBuoy(200, SEA);
    s.airborne = true;
    s.y = SEA - 5;
    s.vy = 3000;
    const step = stepBuoy(s, idle, frameSeconds(5000), flat);
    expect(step.events).toContain('land');
    expect(s.y).toBe(SEA);
    expect(s.airborne).toBe(false);
  });
});

describe('buoy: dive', () => {
  it('dives, reaches full depth mid-dive, and surfaces', () => {
    const s = createBuoy(200, SEA);
    const step = stepBuoy(s, { ...idle, dive: true }, DT, flat);
    expect(step).toMatchObject({ usedDive: true });
    expect(step.events).toContain('dive');
    run(s, BUOY.diveTime / 2 - DT);
    expect(s.depth).toBeGreaterThan(BUOY.diveDepth - 2);
    const events = run(s, BUOY.diveTime / 2 + DT);
    expect(events).toContain('surface');
    expect(s.depth).toBe(0);
  });

  it('cannot hop while diving (the press stays unused)', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, dive: true }, DT, flat);
    const step = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(step.usedJump).toBe(false);
    expect(s.airborne).toBe(false);
  });

  it('cannot dive while airborne', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, jump: true }, DT, flat);
    const step = stepBuoy(s, { ...idle, dive: true }, DT, flat);
    expect(step.usedDive).toBe(false);
  });

  it('respects the dive cooldown', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, dive: true }, DT, flat);
    run(s, BUOY.diveTime + 0.1);
    expect(stepBuoy(s, { ...idle, dive: true }, DT, flat).usedDive).toBe(false);
    run(s, BUOY.diveCd);
    expect(stepBuoy(s, { ...idle, dive: true }, DT, flat).usedDive).toBe(true);
  });
});
