import { describe, expect, it } from 'vitest';
import { PARK, VIEW } from '../tuning';
import { aviationLight, fillLayer, seeded, stepLayer, type LayerSpec, type ParkItem } from './parallax';

const W = VIEW.width;

function expectCovered(items: ParkItem[], spec: LayerSpec): void {
  expect(items.length).toBeGreaterThan(0);
  for (let i = 1; i < items.length; i++) {
    const gap = items[i].x - items[i - 1].x;
    expect(gap).toBeGreaterThanOrEqual(spec.gapMin - 1e-6);
    expect(gap).toBeLessThanOrEqual(spec.gapMax + 1e-6);
  }
  expect(items[0].x).toBeLessThanOrEqual(-spec.margin + spec.gapMax);
  expect(items[items.length - 1].x).toBeGreaterThanOrEqual(W + spec.margin - spec.gapMax);
}

describe('seeded', () => {
  it('is deterministic and stays in [0, 1)', () => {
    const a = seeded(42);
    const b = seeded(42);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('fillLayer', () => {
  for (const name of ['far', 'mid', 'near', 'substation'] as const) {
    it(`fills the ${name} layer edge to edge with in-range items`, () => {
      const spec = PARK[name];
      const items = fillLayer(spec, W, seeded(7));
      expectCovered(items, spec);
      for (const it of items) {
        expect(it.scale).toBeGreaterThanOrEqual(spec.scaleMin);
        expect(it.scale).toBeLessThanOrEqual(spec.scaleMax);
        expect(it.spin).toBeGreaterThanOrEqual(spec.spinMin);
        expect(it.spin).toBeLessThanOrEqual(spec.spinMax);
      }
    });
  }
});

describe('stepLayer', () => {
  it('scrolls at the layer speed and spins rotors', () => {
    const spec = PARK.mid;
    const items = fillLayer(spec, W, seeded(1));
    const before = items.map((i) => ({ ...i }));
    const after = stepLayer(items, spec, 0.1, PARK.scroll, W, seeded(2));
    expect(after[0].x).toBeCloseTo(before[0].x - PARK.scroll * spec.speed * 0.1);
    expect(after[0].angle).toBeCloseTo(before[0].angle + before[0].spin * 0.1);
  });

  it('does nothing on a zero step', () => {
    const spec = PARK.near;
    const items = fillLayer(spec, W, seeded(3));
    const before = items.map((i) => ({ ...i }));
    expect(stepLayer(items, spec, 0, PARK.scroll, W, seeded(4))).toEqual(before);
  });

  it('recycles forever: stays covered and bounded after two minutes', () => {
    for (const name of ['far', 'mid', 'near', 'substation'] as const) {
      const spec = PARK[name];
      const rand = seeded(9);
      let items = fillLayer(spec, W, rand);
      for (let i = 0; i < 120 * 30; i++) items = stepLayer(items, spec, 1 / 30, PARK.scroll, W, rand);
      expectCovered(items, spec);
      expect(items.length).toBeLessThanOrEqual(Math.ceil((W + 2 * spec.margin) / spec.gapMin) + 2);
    }
  });
});

describe('aviationLight', () => {
  it('blinks on and off with a fixed period, the same for every turbine', () => {
    const p = PARK.blinkPeriod;
    expect(aviationLight(0.2 * p)).toBe(1);
    expect(aviationLight(0.85 * p)).toBe(0);
    for (let t = 0; t < 10; t += 0.13) {
      const v = aviationLight(t);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(aviationLight(t + p)).toBeCloseTo(v);
    }
  });
});
