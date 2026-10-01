import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SLOTS, SLOT_KEYS, resolveSlotUrls } from './manifest';
import { PLACEHOLDERS } from './placeholders';

const SPRITE_DIR = fileURLToPath(new URL('../../assets/sprites/', import.meta.url));

describe('sprite slots', () => {
  it('names each file after its key', () => {
    for (const key of SLOT_KEYS) {
      expect(SLOTS[key].key).toBe(key);
      expect(SLOTS[key].file).toBe(`${key}.png`);
    }
  });

  it('has sane sizes and anchors', () => {
    for (const key of SLOT_KEYS) {
      const s = SLOTS[key];
      expect(s.size.w).toBeGreaterThan(0);
      expect(s.size.h).toBeGreaterThan(0);
      expect(s.anchor.x).toBeGreaterThanOrEqual(0);
      expect(s.anchor.x).toBeLessThanOrEqual(1);
      expect(s.anchor.y).toBeGreaterThanOrEqual(0);
      expect(s.anchor.y).toBeLessThanOrEqual(1);
    }
  });

  it('gives every slot a placeholder', () => {
    for (const key of SLOT_KEYS) expect(typeof PLACEHOLDERS[key]).toBe('function');
  });

  it('every file in src/assets/sprites belongs to a slot (catches misnamed drops)', () => {
    const files = readdirSync(SPRITE_DIR).filter((f) => f !== 'SPRITES.md');
    const known = new Set(SLOT_KEYS.map((k) => SLOTS[k].file));
    expect(files.filter((f) => !known.has(f))).toEqual([]);
  });
});

describe('resolveSlotUrls', () => {
  it('maps found files to slots by basename and lists missing slots', () => {
    const { urls, missing, unknown } = resolveSlotUrls({
      '../../assets/sprites/buoy.png': '/assets/buoy-abc.png',
      '../../assets/sprites/tug.png': '/assets/tug-def.png',
    });
    expect(urls).toEqual({ buoy: '/assets/buoy-abc.png', tug: '/assets/tug-def.png' });
    expect(missing).toEqual(SLOT_KEYS.filter((k) => k !== 'buoy' && k !== 'tug'));
    expect(unknown).toEqual([]);
  });

  it('reports files that match no slot, including case mistakes', () => {
    const { urls, unknown } = resolveSlotUrls({
      '/src/assets/sprites/Buoy.png': '/a.png',
      '/src/assets/sprites/bouy.png': '/b.png',
      '/src/assets/sprites/buoy.PNG': '/c.png',
    });
    expect(urls).toEqual({});
    expect(unknown).toEqual(['Buoy.png', 'bouy.png', 'buoy.PNG']);
  });
});
