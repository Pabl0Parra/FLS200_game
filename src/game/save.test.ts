import { describe, expect, it } from 'vitest';
import { SAVE_KEY, defaultSave, loadSave, parseSave, writeSave } from './save';

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    raw: m,
  };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error('SecurityError');
  },
  setItem: (): void => {
    throw new Error('QuotaExceededError');
  },
};

describe('save', () => {
  it('uses the v3 key', () => {
    expect(SAVE_KEY).toBe('buoy-defender:v3');
  });

  it('defaults when nothing is stored', () => {
    expect(loadSave(memoryStorage())).toEqual(defaultSave());
  });

  it('round-trips a full save', () => {
    const s = memoryStorage();
    const data = {
      hi: 4200,
      checkpoint: 3,
      checkpointScore: 1800,
      bestSurvey: { 1: 3, 2: 1 },
      settings: { muted: true, reduceMotion: true },
    };
    expect(writeSave(data, s)).toBe(true);
    expect(loadSave(s)).toEqual(data);
  });

  it('ignores the v2 save key', () => {
    const s = memoryStorage();
    s.setItem('buoy-defender:v1', JSON.stringify({ hi: 999, checkpoint: 2, checkpointScore: 10 }));
    expect(loadSave(s)).toEqual(defaultSave());
  });

  it('defaults on garbage JSON and non-object JSON', () => {
    expect(parseSave('{not json')).toEqual(defaultSave());
    expect(parseSave('42')).toEqual(defaultSave());
    expect(parseSave('null')).toEqual(defaultSave());
    expect(parseSave('[1,2]')).toEqual(defaultSave());
  });

  it('repairs bad fields one by one and keeps the good ones', () => {
    const out = parseSave(
      JSON.stringify({
        hi: -5,
        checkpoint: 0,
        checkpointScore: 'lots',
        bestSurvey: { 1: 2, 2: 9, x: 1, 3: 1.5 },
        settings: { muted: 'yes', reduceMotion: true },
      }),
    );
    expect(out).toEqual({
      hi: 0,
      checkpoint: 1,
      checkpointScore: 0,
      bestSurvey: { 1: 2 },
      settings: { muted: false, reduceMotion: true },
    });
  });

  it('never throws when storage throws', () => {
    expect(loadSave(throwing)).toEqual(defaultSave());
    expect(writeSave(defaultSave(), throwing)).toBe(false);
  });

  it('handles missing storage (no window, as in Node)', () => {
    expect(loadSave()).toEqual(defaultSave());
    expect(writeSave(defaultSave())).toBe(false);
    expect(loadSave(null)).toEqual(defaultSave());
  });

  it('returns a fresh default object each time', () => {
    const a = defaultSave();
    a.settings.muted = true;
    expect(defaultSave().settings.muted).toBe(false);
  });
});
