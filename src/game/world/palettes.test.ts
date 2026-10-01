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
