import { PARK } from '../tuning';

/* Wind park layout: Phaser-free. Each parallax layer is a row of items
   (turbines or substations) that scroll left, spin, and recycle forever. */

export interface LayerSpec {
  /** fraction of the world scroll speed */
  speed: number;
  scaleMin: number;
  scaleMax: number;
  gapMin: number;
  gapMax: number;
  /** rotor spin, rad/s */
  spinMin: number;
  spinMax: number;
  /** how far past each screen edge items live */
  margin: number;
  haze: number;
}

export interface ParkItem {
  x: number;
  scale: number;
  angle: number;
  spin: number;
}

export type Rand = () => number;

/** Small deterministic PRNG (mulberry32), so a level's park can be seeded. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const range = (rand: Rand, lo: number, hi: number): number => lo + (hi - lo) * rand();

function makeItem(spec: LayerSpec, x: number, rand: Rand): ParkItem {
  return {
    x,
    scale: range(rand, spec.scaleMin, spec.scaleMax),
    angle: rand() * Math.PI * 2,
    spin: range(rand, spec.spinMin, spec.spinMax),
  };
}

/** Append items until the row reaches past the right edge. */
function extend(items: ParkItem[], spec: LayerSpec, width: number, rand: Rand): void {
  if (items.length === 0) items.push(makeItem(spec, -spec.margin + rand() * spec.gapMin, rand));
  for (let last = items[items.length - 1]; last.x < width + spec.margin; last = items[items.length - 1]) {
    items.push(makeItem(spec, last.x + range(rand, spec.gapMin, spec.gapMax), rand));
  }
}

export function fillLayer(spec: LayerSpec, width: number, rand: Rand): ParkItem[] {
  const items: ParkItem[] = [];
  extend(items, spec, width, rand);
  return items;
}

/** Scroll and spin, drop items that left on the left, add new ones on the right. */
export function stepLayer(
  items: ParkItem[],
  spec: LayerSpec,
  dt: number,
  scroll: number,
  width: number,
  rand: Rand,
): ParkItem[] {
  if (dt <= 0) return items;
  const dx = scroll * spec.speed * dt;
  for (const it of items) {
    it.x -= dx;
    it.angle += it.spin * dt;
  }
  /* keep one item just past the left margin so coverage never gaps */
  let drop = 0;
  while (drop + 1 < items.length && items[drop + 1].x < -spec.margin) drop++;
  const kept = drop > 0 ? items.slice(drop) : items;
  extend(kept, spec, width, rand);
  return kept;
}

/** Synchronised aviation-light flash, the same for every turbine: 1 lit, 0 dark. */
export function aviationLight(t: number, period: number = PARK.blinkPeriod, on: number = PARK.blinkOn): number {
  const phase = (((t % period) + period) % period) / period;
  return phase < on ? 1 : 0;
}
