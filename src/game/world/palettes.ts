/* Each level is a different corner of the offshore wind build-out (v2 palettes).
   The Director's lighting is applied on top from Phase 3. */

export interface Palette {
  name: string;
  skyTop: string;
  skyMid: string;
  horizon: string;
  horizonGlow: string;
  sunCore: string;
  seaTop: string;
  seaMid: string;
  seaDeep: string;
  farT: string;
  nearT: string;
  nearTAccent: string;
  blade: string;
  crest: string;
}

export const PALETTES: readonly Palette[] = [
  {
    name: 'NORTH SEA',
    skyTop: '#2E86D8',
    skyMid: '#63B8F0',
    horizon: '#BFE8FF',
    horizonGlow: '#FFF3D0',
    sunCore: '#FFFFFF',
    seaTop: '#2FA6D8',
    seaMid: '#1E7BB8',
    seaDeep: '#0C3C6E',
    farT: '#4A93C8',
    nearT: '#E9F4FF',
    nearTAccent: '#F2D22E',
    blade: '#FFFFFF',
    crest: '#E6FAFF',
  },
  {
    name: 'BALTIC SEA',
    skyTop: '#1FB6C4',
    skyMid: '#5FD9DA',
    horizon: '#C6F5EE',
    horizonGlow: '#FFFAD8',
    sunCore: '#FFFFFF',
    seaTop: '#20B39C',
    seaMid: '#13897E',
    seaDeep: '#0A4A50',
    farT: '#3FBDB2',
    nearT: '#EBFBF6',
    nearTAccent: '#FF8C42',
    blade: '#FFFFFF',
    crest: '#DCFFF8',
  },
  {
    name: 'EAST CHINA SEA',
    skyTop: '#7A3FC8',
    skyMid: '#C86AC0',
    horizon: '#FFB27A',
    horizonGlow: '#FFE08A',
    sunCore: '#FFF0C0',
    seaTop: '#B84E9E',
    seaMid: '#7E3A86',
    seaDeep: '#2E1A52',
    farT: '#9A5AB0',
    nearT: '#FFE4F0',
    nearTAccent: '#FFE066',
    blade: '#FFF0FA',
    crest: '#FFE0F5',
  },
];

export function paletteForLevel(level: number): Palette {
  const lv = Number.isInteger(level) && level >= 1 ? level : 1;
  return PALETTES[(lv - 1) % PALETTES.length];
}

export const hexToInt = (hex: string): number => Number.parseInt(hex.slice(1), 16);

/** Blend two #RRGGBB colours; k = 0 gives a, 1 gives b. */
export function mixHex(a: string, b: string, k: number): string {
  const t = Math.min(1, Math.max(0, k));
  const ca = hexToInt(a);
  const cb = hexToInt(b);
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const va = (ca >> shift) & 0xff;
    const vb = (cb >> shift) & 0xff;
    out |= Math.round(va + (vb - va) * t) << shift;
  }
  return `#${out.toString(16).padStart(6, '0').toUpperCase()}`;
}
