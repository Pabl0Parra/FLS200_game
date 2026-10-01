import { describe, expect, it } from 'vitest';
import { PALETTES, hexToInt, paletteForLevel } from './palettes';

describe('palettes', () => {
  it('has the three v2 seas in order', () => {
    expect(PALETTES.map((p) => p.name)).toEqual(['NORTH SEA', 'BALTIC SEA', 'EAST CHINA SEA']);
  });

  it('cycles by level and guards bad levels', () => {
    expect(paletteForLevel(1).name).toBe('NORTH SEA');
    expect(paletteForLevel(3).name).toBe('EAST CHINA SEA');
    expect(paletteForLevel(4).name).toBe('NORTH SEA');
    expect(paletteForLevel(0).name).toBe('NORTH SEA');
    expect(paletteForLevel(Number.NaN).name).toBe('NORTH SEA');
  });

  it('uses only #RRGGBB colours', () => {
    for (const p of PALETTES) {
      for (const [k, v] of Object.entries(p)) {
        if (k !== 'name') expect(v).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it('converts hex to a Phaser colour int', () => {
    expect(hexToInt('#2E86D8')).toBe(0x2e86d8);
    expect(hexToInt('#000000')).toBe(0);
  });
});

describe('mixHex', () => {
  it('blends two colours and clamps the factor', async () => {
    const { mixHex } = await import('./palettes');
    expect(mixHex('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mixHex('#102030', '#FFFFFF', 0)).toBe('#102030');
    expect(mixHex('#102030', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mixHex('#102030', '#FFFFFF', 7)).toBe('#FFFFFF');
    expect(mixHex('#102030', '#FFFFFF', -1)).toBe('#102030');
  });
});
